/**
 * Copyright 2026 Adrian Duffell
 * Licensed under the GNU General Public License v2.0 or later.
 */

import { color } from 'party-js';
import { expect, test } from 'vitest';
import { createSparkleColorSampler, isSparkleColor } from '../sparkle-colors';

test.each( [
	'#fff',
	'#FFFFFF',
	'#f5f5f5',
	'#EFEFEF',
	'#E9E9E9',
	'#E0E0E0',
	'#E4E4E4',
	'#FDFBF7',
	'#FFFFE0',
] )( 'excludes white and near-white shade %s', ( value ) => {
	// Arrange.
	const shade = value;
	// Act.
	const result = isSparkleColor( shade );
	// Assert.
	expect( result ).toBe( false );
} );

test.each( [ '#F81240', '#FFEE85', '#FACC15', '#222', '#000000', '#CCCCCC' ] )(
	'keeps badge shade %s',
	( value ) => {
		// Arrange.
		const shade = value;
		// Act.
		const result = isSparkleColor( shade );
		// Assert.
		expect( result ).toBe( true );
	}
);

test.each( [ undefined, null, '', false, 123 ] )(
	'excludes unset or non-string color %j',
	( value ) => {
		// Arrange.
		const shade = value;
		// Act.
		const result = isSparkleColor( shade );
		// Assert.
		expect( result ).toBe( false );
	}
);

test( 'rejects an invalid color', () => {
	// Arrange.
	const shade = '#invalid';
	// Expect.
	expect( () => isSparkleColor( shade ) ).toThrow( 'invalid color' );
} );

test( 'assigns two background colors, a lighter shade, a darker shade, and a foreground color', () => {
	// Arrange.
	const base = color( '#F81240' );
	const sample = createSparkleColorSampler( '#F81240', '#222' );
	// Act.
	const colors = Array.from( { length: 5 }, ( _, index ) =>
		sample( { index, rng: () => 0 } )
	);
	// Assert.
	expect( colors[ 0 ] ).toEqual( base );
	expect( colors[ 1 ] ).toEqual( base );
	expect( colors[ 2 ].l ).toBeGreaterThan( base.l );
	expect( colors[ 3 ].l ).toBeLessThan( base.l );
	for ( const shade of colors.slice( 2, 4 ) ) {
		expect( shade.a ).toBe( base.a );
		expect( shade.b ).toBe( base.b );
	}
	expect( colors[ 4 ] ).toEqual( color( '#222' ) );
} );

test.each( [
	[ '#fff', '#222', '#222' ],
	[ '#F81240', '#FDFBF7', '#F81240' ],
	[ '#fff', '#fff', '#FACC15' ],
	[ undefined, undefined, '#FACC15' ],
] )(
	'keeps fallback colors visible for %j / %j',
	( background, foreground, expected ) => {
		// Arrange.
		const sample = createSparkleColorSampler( background, foreground );
		// Act.
		const base = sample( { index: 0, rng: () => 0 } );
		const text = sample( { index: 4, rng: () => 0 } );
		// Assert.
		expect( base ).toEqual( color( expected ) );
		expect( text ).toEqual( base );
	}
);

test( 'keeps a lighter gray shade from becoming whiteish', () => {
	// Arrange.
	const sample = createSparkleColorSampler( '#CCCCCC', '#222' );
	// Act.
	const lighter = sample( { index: 2, rng: () => 0 } );
	// Assert.
	expect( lighter.l ).toBeGreaterThan( color( '#CCCCCC' ).l );
	expect( lighter.l ).toBeLessThan( 0.9 );
} );
