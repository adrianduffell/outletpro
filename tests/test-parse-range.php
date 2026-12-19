<?php
/**
 * Tests for parse_range().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use function OutletPro\parse_range;

require_once dirname( __DIR__ ) . '/includes/vanilla.php';

class Test_Parse_Range extends TestCase {

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider valid_ranges
	 */
	#[DataProvider( 'valid_ranges' )]
	public function test_returns_the_range_bounds( string $range, int $start, ?int $end ): void {
		// Arrange and act.
		$bounds = parse_range( $range );

		// Assert.
		$this->assertSame( array( $start, $end ), $bounds );
	}

	/**
	 * Provide supported range forms.
	 *
	 * @return array<array{string, int, int|null}>
	 */
	public static function valid_ranges(): array {
		return array(
			array( '[1..2]', 1, 2 ),
			array( '[1]', 1, 1 ),
			array( '[2..4]', 2, 4 ),
			array( '[3..]', 3, null ),
		);
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider invalid_ranges
	 */
	#[DataProvider( 'invalid_ranges' )]
	public function test_rejects_invalid_ranges( string $range ): void {
		// Expect.
		$this->expectException( InvalidArgumentException::class );

		// Act.
		parse_range( $range );
	}

	/**
	 * Provide invalid boundaries and delimiters.
	 *
	 * @return array<array{string}>
	 */
	public static function invalid_ranges(): array {
		return array(
			array( '1..2' ),
			array( '{1..2}' ),
			array( 'price[1..2]' ),
			array( '[1..2' ),
			array( '[0]' ),
			array( '[-1]' ),
			array( '[2..1]' ),
			array( '[1.2]' ),
			array( '[99999999999999999999999]' ),
		);
	}
}
