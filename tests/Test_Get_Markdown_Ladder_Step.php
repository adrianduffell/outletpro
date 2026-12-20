<?php
/**
 * Tests for get_markdown_ladder_step().
 *
 * @package OutletPro
 * @copyright 2026 Adrian Duffell
 * @license GNU General Public License v2.0 or later
 */

use PHPUnit\Framework\Attributes\DataProvider;
use function OutletPro\get_markdown_ladder_step;
use const OutletPro\OUTLET_MARKDOWN_LADDER_OPTION;

class Test_Get_Markdown_Ladder_Step extends WP_UnitTestCase {

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider outlet_days
	 */
	#[DataProvider( 'outlet_days' )]
	public function test_returns_the_latest_due_markdown( int $day, int $expected ): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 45, 70 ), array( 1, 30 ), array( 15, 50 ) ) );
		// Act.
		$markdown = get_markdown_ladder_step( $day );
		// Assert.
		$this->assertSame( $expected, $markdown );
	}

	/**
	 * Provide outlet days and their applicable markdowns.
	 *
	 * @return array<array{int, int}>
	 */
	public static function outlet_days(): array {
		return array(
			array( 1, 30 ),
			array( 14, 30 ),
			array( 15, 50 ),
			array( 29, 50 ),
			array( 45, 70 ),
			array( 50, 70 ),
		);
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider invalid_outlet_days
	 */
	#[DataProvider( 'invalid_outlet_days' )]
	public function test_rejects_an_invalid_day( int $day ): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( array( 1, 30 ) ) );
		// Expect.
		$this->expectException( InvalidArgumentException::class );
		// Act.
		get_markdown_ladder_step( $day );
	}

	/**
	 * Provide invalid outlet days.
	 *
	 * @return array<array{int}>
	 */
	public static function invalid_outlet_days(): array {
		return array(
			array( 0 ),
			array( -1 ),
		);
	}

	public function test_returns_null_without_a_stored_ladder(): void {
		// Arrange.
		delete_option( OUTLET_MARKDOWN_LADDER_OPTION );
		// Act.
		$markdown = get_markdown_ladder_step( 1 );
		// Assert.
		$this->assertNull( $markdown );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider ladders_without_a_due_step
	 * @param array<array{int, int}> $ladder Configured ladder.
	 */
	#[DataProvider( 'ladders_without_a_due_step' )]
	public function test_returns_null_without_a_due_step( array $ladder ): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, $ladder );
		// Act.
		$markdown = get_markdown_ladder_step( 1 );
		// Assert.
		$this->assertNull( $markdown );
	}

	/**
	 * Provide ladders without an immediate markdown.
	 *
	 * @return array<array{array<array{int, int}>}>
	 */
	public static function ladders_without_a_due_step(): array {
		return array(
			array( array() ),
			array( array( array( 2, 30 ), array( 15, 50 ) ) ),
		);
	}

	public function test_rejects_a_non_array_ladder(): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, 'invalid' );
		// Expect.
		$this->expectException( RuntimeException::class );
		// Act.
		get_markdown_ladder_step( 1 );
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider malformed_ladder_steps
	 * @param mixed $step Configured ladder step.
	 * @phpcsSuppress SlevomatCodingStandard.TypeHints.ParameterTypeHint.MissingNativeTypeHint
	 */
	#[DataProvider( 'malformed_ladder_steps' )]
	public function test_rejects_a_malformed_step( $step ): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, array( $step ) );
		// Expect.
		$this->expectException( RuntimeException::class );
		// Act.
		get_markdown_ladder_step( 1 );
	}

	/**
	 * Provide malformed ladder steps.
	 *
	 * @return array<array{mixed}>
	 */
	public static function malformed_ladder_steps(): array {
		return array(
			array( new stdClass() ),
			array( array( 1 => 30 ) ),
			array( array( 1 ) ),
			array( array( 0, 30 ) ),
			array( array( -1, 30 ) ),
			array( array( '1', 30 ) ),
		);
	}

	// phpcs:ignore Generic.Commenting.DocComment.MissingShort -- PHPUnit data provider metadata.
	/**
	 * @dataProvider invalid_ladder_percentages
	 * @param array<array<mixed>> $ladder Configured ladder.
	 */
	#[DataProvider( 'invalid_ladder_percentages' )]
	public function test_rejects_an_invalid_percentage( array $ladder ): void {
		// Arrange.
		update_option( OUTLET_MARKDOWN_LADDER_OPTION, $ladder );
		// Expect.
		$this->expectException( RuntimeException::class );
		// Act.
		get_markdown_ladder_step( 1 );
	}

	/**
	 * Provide invalid percentages for the selected ladder step.
	 *
	 * @return array<array{array<array<mixed>>}>
	 */
	public static function invalid_ladder_percentages(): array {
		return array(
			array( array( array( 1, 0 ) ) ),
			array( array( array( 1, 101 ) ) ),
			array( array( array( 1, 30.5 ) ) ),
			array( array( array( 1, '30' ) ) ),
			array( array( array( 1, null ) ) ),
		);
	}
}
