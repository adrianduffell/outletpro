/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { act, fireEvent, render, waitFor } from '@testing-library/react';
import apiFetch from '@wordpress/api-fetch';
import { store as coreStore } from '@wordpress/core-data';
import { RegistryProvider } from '@wordpress/data';
import { expect, test, vi } from 'vitest';
import ProductPrice from '../ProductPrice';
import OutletToggle from '../OutletToggle';
import type { MarkdownSettings } from '../markdown-price';
import { getProductRow } from '../presentation';
import { registerProductEntity } from '../../../data/products';
import { PRODUCT_ENTITY } from '../../../data/products/product-entity';
import { getVariationEntity } from '../../../data/products/variation-entity';
import {
	createProduct,
	createProductsRegistry,
} from '../../../data/products/test-utils/store-fixtures';
import { createEditorRegistry, currency } from '../../test-utils';

vi.mock( '@wordpress/api-fetch', () => ( { default: vi.fn() } ) );

test.each( [ 'simple', 'variable' ] )(
	'reopens %s markdown choices using current unsaved edits',
	async ( type ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const variable = type === 'variable';
		const product = createProduct( {
			type,
			outletpro: { is_outlet: true },
			regular_price: variable ? '' : '10',
			sale_price: variable ? '' : '7',
			on_sale: ! variable,
			variations: variable ? [ 21 ] : [],
		} );
		vi.mocked( apiFetch )
			.mockReset()
			.mockResolvedValue( [
				{ id: 21, regular_price: '10', sale_price: '7', on_sale: true },
			] );
		const registry = createProductsRegistry( [ product ] );
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ getProductRow( product, true ) }
					settings={ { outletpro_markdown_levels: [ 30, 50 ] } }
				/>
			</RegistryProvider>
		);
		const trigger = await view.findByRole( 'button', {
			name: /Change markdown for Hat$/,
		} );
		fireEvent.click( trigger );
		await waitFor( () =>
			expect(
				view.getByRole( 'button', { name: /30% off/, pressed: true } )
			).toBeVisible()
		);
		fireEvent.click( trigger );
		const entity = variable
			? getVariationEntity( product )
			: PRODUCT_ENTITY;
		// Act.
		act( () => {
			registry
				.dispatch( coreStore )
				.editEntityRecord(
					entity.kind,
					entity.name,
					variable ? 21 : product.id,
					{
						regular_price: '20',
						sale_price: '10',
					}
				);
		} );
		fireEvent.click( trigger );
		// Assert.
		expect(
			view.getByRole( 'button', { name: /50% off/, pressed: true } )
		).toHaveTextContent( '£10.00' );
		expect(
			view.getByRole( 'button', { name: /30% off/ } )
		).toHaveTextContent( '£14.00' );
	}
);

test.each( [ 'simple', 'variable' ] )(
	'updates open %s markdown choices from unsaved edits',
	async ( type ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const variable = type === 'variable';
		const product = createProduct( {
			type,
			outletpro: { is_outlet: true },
			regular_price: variable ? '' : '10',
			variations: variable ? [ 21 ] : [],
		} );
		vi.mocked( apiFetch )
			.mockReset()
			.mockResolvedValue( [
				{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
			] );
		const registry = createProductsRegistry( [ product ] );
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ getProductRow( product, true ) }
					settings={ { outletpro_markdown_levels: [ 30, 50 ] } }
				/>
			</RegistryProvider>
		);
		fireEvent.click(
			await view.findByRole( 'button', {
				name: /Change markdown for Hat$/,
			} )
		);
		const entity = variable
			? getVariationEntity( product )
			: PRODUCT_ENTITY;
		// Act.
		act( () => {
			registry
				.dispatch( coreStore )
				.editEntityRecord(
					entity.kind,
					entity.name,
					variable ? 21 : product.id,
					{
						regular_price: '20',
						sale_price: '10',
					}
				);
		} );
		// Assert.
		expect(
			view.getByRole( 'button', { name: /50% off/, pressed: true } )
		).toHaveTextContent( '£10.00' );
		expect(
			view.getByRole( 'button', { name: /30% off/ } )
		).toHaveTextContent( '£14.00' );
	}
);

test.each( [
	{
		title: 'regular price',
		sale: '',
		onSale: false,
		accessibleName: '£10.00 Change markdown for Hat',
	},
	{
		title: 'sale prices',
		sale: '7.00',
		onSale: true,
		accessibleName: 'Original price: £10.00. £7.00 Change markdown for Hat',
	},
] )(
	'keeps $title in the price trigger name',
	( { sale, onSale, accessibleName } ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const product = createProduct( {
			outletpro: { is_outlet: true },
			sale_price: sale,
			on_sale: onSale,
		} );
		const registry = createProductsRegistry( [ product ] );
		// Act.
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ getProductRow( product, true ) }
					settings={ { outletpro_markdown_levels: [ 30 ] } }
				/>
			</RegistryProvider>
		);
		// Assert.
		expect(
			view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
		).toHaveAccessibleName( accessibleName );
	}
);

test.each( [
	{ sale: '7.005', formatted: '£7.01' },
	{ sale: '7.0001', formatted: '£7.00' },
] )( 'displays unmatched saved sale $sale', ( { sale, formatted } ) => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( {
		outletpro: { is_outlet: true },
		sale_price: sale,
		on_sale: true,
	} );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: [ 30, 50 ] } }
			/>
		</RegistryProvider>
	);
	// Act.
	const price = view.getByRole( 'button', {
		name: /Change markdown for Hat$/,
	} );
	fireEvent.click( price );
	// Assert.
	expect( price ).toHaveAccessibleName(
		`Original price: £10.00. ${ formatted } Change markdown for Hat`
	);
	expect(
		view.getAllByRole( 'button', { name: /% off/, pressed: false } )
	).toHaveLength( 2 );
} );

test.each( [ 'simple', 'variable' ] )(
	'keeps non-outlet %s product prices read-only',
	async ( type ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const product = createProduct( {
			type,
			variations: type === 'variable' ? [ 21 ] : [],
		} );
		vi.mocked( apiFetch )
			.mockReset()
			.mockResolvedValue( [
				{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
			] );
		const registry = createProductsRegistry( [ product ] );
		// Act.
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ getProductRow( product, true ) }
					settings={ { outletpro_markdown_levels: [ 30 ] } }
				/>
			</RegistryProvider>
		);
		// Assert.
		expect( await view.findByText( '£10.00' ) ).toBeVisible();
		expect(
			view.queryByRole( 'button', { name: /Change markdown for Hat$/ } )
		).not.toBeInTheDocument();
	}
);

test( 'allows manual markdowns after pending outlet inclusion', () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct();
	const registry = createProductsRegistry( [ product ] );
	const item = getProductRow( product, true );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ item }
				settings={ {
					outletpro_auto_markdown: false,
					outletpro_markdown_levels: [ 30 ],
				} }
			/>
			<OutletToggle item={ item } />
		</RegistryProvider>
	);
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	fireEvent.click(
		view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	fireEvent.click( view.getByRole( 'button', { name: /30% off/ } ) );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£7.00'
	);
} );

test.each( [ true, '1' ] )(
	'leaves an opted-out preview unselected for metadata value %s',
	( value ) => {
		// Arrange.
		vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
		const product = createProduct( {
			meta_data: [ { key: '_outletpro_disable_auto_markdown', value } ],
		} );
		const registry = createProductsRegistry( [ product ] );
		const item = getProductRow( product, true );
		const view = render(
			<RegistryProvider value={ registry }>
				<ProductPrice
					item={ item }
					settings={ {
						outletpro_auto_markdown: true,
						outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
						outletpro_markdown_levels: [ 30 ],
					} }
				/>
				<OutletToggle item={ item } />
			</RegistryProvider>
		);
		// Act.
		fireEvent.click( view.getByRole( 'checkbox' ) );
		fireEvent.click(
			view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
		);
		// Assert.
		expect(
			view.getByRole( 'button', { name: /30% off/ } )
		).toHaveAttribute( 'aria-pressed', 'false' );
	}
);

test( 'closes markdown editing after pending outlet removal', () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( { outletpro: { is_outlet: true } } );
	const registry = createProductsRegistry( [ product ] );
	const item = getProductRow( product, true );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ item }
				settings={ { outletpro_markdown_levels: [ 30 ] } }
			/>
			<OutletToggle item={ item } />
		</RegistryProvider>
	);
	fireEvent.click(
		view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	// Act.
	fireEvent.click( view.getByRole( 'checkbox' ) );
	// Assert.
	expect(
		view.queryByRole( 'button', { name: /Change markdown for Hat$/ } )
	).not.toBeInTheDocument();
	expect(
		view.queryByRole( 'dialog', { name: 'Price markdown' } )
	).not.toBeInTheDocument();
} );

test( 'stages a simple product markdown in Core Data', () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const metadata = [ { id: 2, key: 'unrelated', value: 'kept' } ];
	const product = createProduct( {
		outletpro: { is_outlet: true },
		date_on_sale_from: '2030-01-01T00:00:00',
		date_on_sale_to: '2031-01-01T00:00:00',
		meta_data: metadata,
	} );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: [ 30, 50 ] } }
			/>
		</RegistryProvider>
	);
	// Act.
	fireEvent.click(
		view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	fireEvent.click( view.getByRole( 'button', { name: /30% off/ } ) );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toHaveTextContent(
		'£7.00'
	);
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				product.id
			)
	).toEqual( {
		sale_price: '7.00',
		date_on_sale_from: '',
		date_on_sale_from_gmt: '',
		date_on_sale_to: '',
		date_on_sale_to_gmt: '',
		meta_data: [
			...product.meta_data,
			{ key: '_outletpro_disable_auto_markdown', value: true },
		],
	} );
} );

test( 'deselects a numerically matching sale to remove markdown', () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const metadata = [
		{ id: 3, key: '_outletpro_disable_auto_markdown', value: true },
	];
	const product = createProduct( {
		outletpro: { is_outlet: true },
		sale_price: '7.0000',
		on_sale: true,
		meta_data: metadata,
	} );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: [ 30 ] } }
			/>
		</RegistryProvider>
	);
	fireEvent.click(
		view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	const option = view.getByRole( 'button', {
		name: /30% off/,
		pressed: true,
	} );
	// Act.
	fireEvent.click( option );
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toBeNull();
	expect( view.container ).toHaveTextContent( '£10.00' );
	expect(
		registry
			.select( coreStore )
			.getEntityRecordEdits(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				product.id
			)
	).toMatchObject( {
		sale_price: '',
		date_on_sale_from: '',
		date_on_sale_from_gmt: '',
		date_on_sale_to: '',
		date_on_sale_to_gmt: '',
	} );
	expect(
		registry
			.select( coreStore )
			.getEditedEntityRecord(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				product.id
			)
	).toMatchObject( { meta_data: product.meta_data } );
} );

test( 'retains unsaved variation edits across remounting', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( {
		outletpro: { is_outlet: true },
		type: 'variable',
		regular_price: '',
		variations: [ 21, 22, 23 ],
	} );
	const variations = [
		{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
		{ id: 22, regular_price: '20', sale_price: '', on_sale: false },
		{ id: 23, regular_price: '', sale_price: '', on_sale: false },
	];
	vi.mocked( apiFetch ).mockReset().mockResolvedValue( variations );
	const registry = createProductsRegistry( [ product ] );
	const renderPrice = () => (
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: [ 30, 50 ] } }
			/>
		</RegistryProvider>
	);
	const view = render( renderPrice() );
	fireEvent.click(
		await view.findByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	fireEvent.click( view.getByRole( 'button', { name: /30% off/ } ) );
	const { kind, name } = getVariationEntity( product );
	expect(
		registry.select( coreStore ).hasEditsForEntityRecord( kind, name, 23 )
	).toBe( false );
	// Act.
	view.unmount();
	const remounted = render( renderPrice() );
	// Assert.
	expect( remounted.container ).toHaveTextContent( '£7.00–£14.00' );
	fireEvent.click(
		remounted.getByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	await waitFor( () =>
		expect(
			remounted.getByRole( 'button', { name: /30% off/, pressed: true } )
		).toBeVisible()
	);
	expect( apiFetch ).toHaveBeenCalledTimes( 1 );
} );

test( 'validates every variation before staging any edit', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( {
		outletpro: { is_outlet: true },
		type: 'variable',
		regular_price: '',
		variations: [ 21, 22 ],
	} );
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( [
			{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
			{ id: 22, regular_price: '0.01', sale_price: '', on_sale: false },
		] );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: [ 30, 100 ] } }
			/>
		</RegistryProvider>
	);
	fireEvent.click(
		await view.findByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	// Act.
	fireEvent.click( view.getByRole( 'button', { name: /30% off/ } ) );
	// Assert.
	expect( view.getByRole( 'button', { name: /30% off/ } ) ).toBeDisabled();
	expect( view.getByRole( 'button', { name: /100% off/ } ) ).toBeDisabled();
	expect(
		registry.select( coreStore ).__experimentalGetDirtyEntityRecords()
	).toEqual( [] );
} );

test( 'uses confirmed sale status after saving', async () => {
	// Arrange.
	vi.stubGlobal( 'wc', { wcSettings: { CURRENCY: currency } } );
	const product = createProduct( { outletpro: { is_outlet: true } } );
	const registry = createProductsRegistry( [ product ] );
	const view = render(
		<RegistryProvider value={ registry }>
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ { outletpro_markdown_levels: [ 30 ] } }
			/>
		</RegistryProvider>
	);
	fireEvent.click(
		view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	fireEvent.click( view.getByRole( 'button', { name: /30% off/ } ) );
	vi.mocked( apiFetch )
		.mockReset()
		.mockResolvedValue( {
			...product,
			sale_price: '7.00',
			on_sale: false,
			meta_data: [
				{ key: '_outletpro_disable_auto_markdown', value: true },
			],
		} );
	// Act.
	await act( async () =>
		registry
			.dispatch( coreStore )
			.saveEditedEntityRecord(
				PRODUCT_ENTITY.kind,
				PRODUCT_ENTITY.name,
				product.id,
				{ throwOnError: true }
			)
	);
	// Assert.
	expect( view.container.querySelector( 'ins' ) ).toBeNull();
	fireEvent.click(
		view.getByRole( 'button', { name: /Change markdown for Hat$/ } )
	);
	expect( view.getByRole( 'button', { name: /30% off/ } ) ).toHaveAttribute(
		'aria-pressed',
		'false'
	);
} );

test.each( [
	{ type: 'simple', savedLevels: [ 30 ] },
	{ type: 'simple', savedLevels: [] },
	{ type: 'variable', savedLevels: [ 30 ] },
	{ type: 'variable', savedLevels: [] },
] )(
	'offers pending markdown choices for $type products with saved levels $savedLevels',
	async ( { type, savedLevels } ) => {
		// Arrange.
		const settings = { outletpro_markdown_levels: savedLevels };
		const { registry, wrapper } = createEditorRegistry( settings );
		const product = createProduct( {
			type,
			outletpro: { is_outlet: true },
			regular_price: type === 'variable' ? '' : '10',
			variations: type === 'variable' ? [ 21, 22 ] : [],
		} );
		vi.mocked( apiFetch )
			.mockReset()
			.mockResolvedValue( [
				{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
				{ id: 22, regular_price: '20', sale_price: '', on_sale: false },
			] );
		registerProductEntity( registry );
		const { kind, name } = PRODUCT_ENTITY;
		const data = registry.dispatch( coreStore );
		data.receiveEntityRecords( kind, name, [ product ] );
		data.finishResolution( 'getEntityRecord', [ kind, name, product.id ] );
		const view = render(
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ settings }
			/>,
			{ wrapper }
		);
		// Act.
		act( () => {
			data.editEntityRecord( 'root', 'site', undefined, {
				outletpro_markdown_levels: [ 50 ],
			} );
		} );
		fireEvent.click(
			await view.findByRole( 'button', {
				name: /Change markdown for Hat$/,
			} )
		);
		// Assert.
		expect(
			view.getByRole( 'button', { name: /50% off/ } )
		).toHaveTextContent( type === 'variable' ? '£5.00–£10.00' : '£5.00' );
		expect(
			view.queryByRole( 'button', { name: /30% off/ } )
		).not.toBeInTheDocument();
	}
);

test( 'hides markdown choices when the pending levels are empty', () => {
	// Arrange.
	const settings = { outletpro_markdown_levels: [ 30 ] };
	const { registry, wrapper } = createEditorRegistry( settings );
	const product = createProduct( { outletpro: { is_outlet: true } } );
	registerProductEntity( registry );
	const { kind, name } = PRODUCT_ENTITY;
	const data = registry.dispatch( coreStore );
	data.receiveEntityRecords( kind, name, [ product ] );
	data.finishResolution( 'getEntityRecord', [ kind, name, product.id ] );
	const view = render(
		<ProductPrice
			item={ getProductRow( product, true ) }
			settings={ settings }
		/>,
		{ wrapper }
	);
	// Act.
	act( () => {
		data.editEntityRecord( 'root', 'site', undefined, {
			outletpro_markdown_levels: [],
		} );
	} );
	// Assert.
	expect(
		view.queryByRole( 'button', { name: /Change markdown for Hat$/ } )
	).not.toBeInTheDocument();
} );

test.each( [ 'simple', 'variable' ] )(
	'resets a %s automatic preview using an unsaved markdown level',
	async ( type ) => {
		// Arrange.
		vi.mocked( window.matchMedia ).mockReturnValue( {
			...window.matchMedia( '' ),
			matches: true,
		} );
		const settings: MarkdownSettings = {
			outletpro_auto_markdown: true,
			outletpro_markdown_levels: [ 30 ],
			outletpro_automarkdown_ladder: [ [ 1, 30 ] ],
		};
		const { registry, wrapper } = createEditorRegistry( settings );
		const product = createProduct( {
			type,
			regular_price: type === 'variable' ? '' : '10',
			variations: type === 'variable' ? [ 21, 22 ] : [],
		} );
		vi.mocked( apiFetch )
			.mockReset()
			.mockResolvedValue( [
				{ id: 21, regular_price: '10', sale_price: '', on_sale: false },
				{ id: 22, regular_price: '20', sale_price: '', on_sale: false },
			] );
		registerProductEntity( registry );
		const { kind, name } = PRODUCT_ENTITY;
		const data = registry.dispatch( coreStore );
		data.receiveEntityRecords( kind, name, [ product ] );
		data.finishResolution( 'getEntityRecord', [ kind, name, product.id ] );
		data.editEntityRecord( kind, name, product.id, {
			outletpro: { is_outlet: true },
		} );
		data.editEntityRecord( 'root', 'site', undefined, {
			outletpro_markdown_levels: [ 50 ],
			outletpro_automarkdown_ladder: [ [ 1, 50 ] ],
		} );
		const view = render(
			<ProductPrice
				item={ getProductRow( product, true ) }
				settings={ settings }
			/>,
			{ wrapper }
		);
		fireEvent.click(
			await view.findByRole( 'button', {
				name: /Change markdown for Hat$/,
			} )
		);
		// Act.
		fireEvent.click(
			view.getByRole( 'button', { name: /50% off/, pressed: true } )
		);
		// Assert.
		expect( view.container.querySelector( 'ins' ) ).toBeNull();
		expect( view.container ).toHaveTextContent(
			type === 'variable' ? '£10.00–£20.00' : '£10.00'
		);
	}
);
