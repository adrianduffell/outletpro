<?php
/**
 * Tests for calculate_sale_price().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use function OutletPro\calculate_sale_price;

require_once dirname( __DIR__ ) . '/includes/vanilla.php';

class Test_Calculate_Sale_Price extends TestCase {

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider calculate_sale_price
	 */
	#[DataProvider( 'calculate_sale_price' )]
	public function test_calculates_smart_sale_prices_while_meeting_the_markdown( string $regular_price, int $markdown, string $expected ): void {
		// Act.
		$sale_price = calculate_sale_price( $regular_price, $markdown );

		// Assert.
		$this->assertSame( $expected, $sale_price );
		$this->assertGreaterThanOrEqual( $markdown - 1e-9, ( 1 - $sale_price / $regular_price ) * 100 );
	}

	/**
	 * Provide prices across ending rules, store precision, and fallback boundaries.
	 *
	 * @return array<int, array{string, int, string}>
	 * @throws RuntimeException If the shared CSV fixture cannot be read or is invalid.
	 */
	public static function calculate_sale_price(): array { // phpcs:ignore Generic.Metrics.NestingLevel.MaxExceeded -- Validate shared CSV rows before providing test cases.
		$lines = file( dirname( __DIR__ ) . '/fixtures/charm-pricing.csv', FILE_IGNORE_NEW_LINES );
		if ( false === $lines ) {
			throw new RuntimeException( 'Sale price fixture could not be read.' );
		}
		if ( array( 'price', 'markdown', 'expected' ) !== str_getcsv( array_shift( $lines ), ',', '"', '' ) ) {
			throw new RuntimeException( 'Sale price fixture header is invalid.' );
		}

		$cases = array();
		foreach ( $lines as $line ) {
			$row = str_getcsv( $line, ',', '"', '' );
			if ( 3 !== count( $row ) ) {
				throw new RuntimeException( 'Sale price fixture row is invalid.' );
			}
			$markdown = filter_var( $row[1], FILTER_VALIDATE_INT );
			if ( false === $markdown ) {
				throw new RuntimeException( 'Sale price fixture markdown is invalid.' );
			}
			$cases[] = array( $row[0], $markdown, $row[2] );
		}
		return $cases;
	}

	public function test_rejects_a_zero_markdown_price(): void {
		// Expect.
		$this->expectException( DomainException::class );
		// Act.
		calculate_sale_price( '0.00', 30 );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider unrepresentable_markdowns
	 */
	#[DataProvider( 'unrepresentable_markdowns' )]
	public function test_rejects_a_markdown_that_would_make_a_positive_price_free( string $regular_price, int $markdown ): void {
		// Expect.
		$this->expectException( DomainException::class );
		// Act.
		calculate_sale_price( $regular_price, $markdown );
	}

	/**
	 * Provide markdowns that cannot retain a positive price at the given precision.
	 *
	 * @return array<int, array{string, int}>
	 */
	public static function unrepresentable_markdowns(): array {
		return array(
			array( '1', 30 ),
			array( '95', 99 ),
			array( '0.1', 1 ),
			array( '0.01', 30 ),
			array( '0.10', 99 ),
			array( '0.001', 30 ),
			array( '0.0001', 30 ),
		);
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider invalid_arguments
	 */
	#[DataProvider( 'invalid_arguments' )]
	public function test_rejects_invalid_arguments_and_non_finite_calculations( string $regular_price, int $markdown, string $exception, string $message ): void {
		// Expect.
		$this->expectException( $exception );
		$this->expectExceptionMessage( $message );

		// Act.
		calculate_sale_price( $regular_price, $markdown );
	}

	/**
	 * Provide invalid inputs and calculations that exceed finite precision.
	 *
	 * @return array<int, array{string, int, string, string}>
	 */
	public static function invalid_arguments(): array {
		return array(
			array( '', 30, InvalidArgumentException::class, 'Regular price must be numeric.' ),
			array( 'not-a-price', 30, InvalidArgumentException::class, 'Regular price must be numeric.' ),
			array( '-1.00', 30, InvalidArgumentException::class, 'Regular price must not be negative.' ),
			array( '1e309', 30, InvalidArgumentException::class, 'Regular price must be finite.' ),
			array( '100.00', 0, InvalidArgumentException::class, 'Markdown is below the allowed range.' ),
			array( '100.00', -1, InvalidArgumentException::class, 'Markdown is below the allowed range.' ),
			array( '100.00', 101, InvalidArgumentException::class, 'Markdown exceeds the allowed range.' ),
			array( '1e2', 30, InvalidArgumentException::class, 'Regular price must be a formatted decimal string.' ),
			array( '+1.95', 30, InvalidArgumentException::class, 'Regular price must be a formatted decimal string.' ),
			array( '10.', 30, InvalidArgumentException::class, 'Regular price must be a formatted decimal string.' ),
			array( '100.' . str_repeat( '0', 309 ), 30, InvalidArgumentException::class, 'Price precision is invalid.' ),
			array( '1' . str_repeat( '0', 308 ) . '.00', 90, RuntimeException::class, 'Sale price is invalid.' ),
			array( '1' . str_repeat( '0', 306 ) . '.000', 10, RuntimeException::class, 'Sale price is invalid.' ),
		);
	}
}
