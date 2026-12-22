# Instructions for agents

## Environment

* The project ships with a wp-env config. Agents may use the test environment
  to complete tasks. Use command `npm run wp-env status` and other wp-env
  commands to access it.
* Tests are run from npm scripts:
  Client-side unit tests - `npm run test:unit`
  WordPress integration tests - `npm run test:wp`
  End-to-end tests - `npm run test:e2e`

## Code style

* Use functions instead of classes, and as much as possible, pure functions with
  no side effects.
* Ensure code passes lint checks, e.g with `npm run lint:css`,
  `npm run lint:js`, `npm run lint:md-docs`, `npm run lint:php`.
* Write unit tests for new functions.
* Don't cast variables, except in extreme circumstances (in which case the
  occurrence should be thoroughly documented). It is better to fail fast than
  coerce possibly corrupted values and land in an unknown state.
* Fast-fail on error: prefer throwing exceptions for unrecoverable internal
  errors; only recover/continue at system boundaries (e.g. hooks/requests) after
  logging and returning a safe default.
* Guards: Don't add OR conditions in guard clauses. Instead of combining
  multiple conditions with `||`, write each guard as separate `if` statements to
  improve readability and debugging.

## Logging

* Exception messages should be plain strings. No dynamic strings. Don't include
  any debugging info beyond a meaningful message.
* Log an error when catching a system-level failure in a try-catch block. Log:
  "Page ID could not be retrieved". Don't log: "Email address validation
  failed".
* When a WP_Error is encountered, consider logging before throwing an exception
  as the context won't be transferred to the exception.

## DB Migrations

Migrations are a best effort, and may not work in all cases. The plugin code
should degrade gracefully if it encounters non-migrated data. Migrations
should be backwards compatible to allow the plugin to be rolled back to an
earlier version without changes in behavior.

Increment `DB_VERSION` when a migration is required for the next release. Check
that it hasn't already been incremented for that release by comparing `VERSION`
with the "Last updated" comment on `DB_VERSION`, ignoring the `-dev` suffix.
Update the "Last updated" comment whenever `DB_VERSION` is incremented.

## Pull Requests

* PRs should be fewer than 500 lines in size.
* Make changes to public functions in a dedicated PR. Do not mix changes to
  public functions and internal functions in the same PR.
* Include manual test instructions in the PR description. Provide required
  commands for copy/paste, e.g. `npm i` when packages change, or
  `wp option set ....` to arrange options into a pre-defined state.

### Pull request titles

PR titles should be succinct and thematic, not a complete summary of every
change. Do not write titles as a comma-separated list of edits. Instead, choose
a short title that reflects the main intent of the PR. The description should
explain the detailed scope.

For example, prefer `Standardize hooks` over `Rename WordPress hook callbacks
with _hook suffix, add @internal and Fired by docblocks, hardcode namespace`.

## Tests

* Unit tests verify one behavior of the unit under test. Do not use "and" in
  test names. Split combined behaviors into separate tests. Multiple assertions
  are on allowed when they verify the same behavior.
* Tests should survive a refactor of the code without needing modification. Do
  not test internal implementation details, including using spies to assert
  internal call counts and arguments.
* New JavaScript unit tests use Vitest.
* Tests should be in the global namespace. Deliberately add `use` statements to
  import the namespaced classes, functions, and constants used in the tests.
* PHPUnit tests should test one function per file.
* Name PHPUnit test files and classes after the function.
* Each test is self-contained. Never use shared `setUp` / `tearDown` or similar
  variants in PHPUnit, nor `test.beforeEach` / `test.afterEach` in Playwright.
  Each test is responsible for arranging the environment to be the exact state
  it needs.
* Use Arrange-Act-Assert, or (where applicable) Arrange-Expect-Act pattern. Use
  comment headings in the test code, e.g. `// Arrange.`, `// Act.`, `// Assert.`
* The test's function name should describe the test. A docblock should not be
  added to the test as that would create redundancy.
* Don't use `ob_start` in tests. Use PHPUnit's `expect*` methods and the
  Arrange-Expect-Act pattern. Use `expectException()` for exceptions and
  `expectOutputRegex()` or `expectOutputString()` for echo/printed output.
* When writing tests for hooked functions (those with a `_hook` suffix), use
  indirect WordPress routines to fire the hook rather than directly calling the
  hooked function. For example, if `my_title_hook()` hooks `the_title`, call
  WordPress' `get_the_title()` to test the whole integration.
* End-to-end tests are used to assert core user flows in a browser. Do not use
  them for edge-cases.

### Mocks

* If it talks to the outside world, mock it; if it's part of the app or React,
  do not.
* MSW is used to mock network requests. Do not mock fetch.
* Do not mock internal implementation details.
* Define mock behaviour per test (e.g. in Jest, with `mockResolvedValue`), not
  globally (avoid global mocks where possible).

## Git workflow

* GitHub flow is used to commit changes.
* New branches start from the latest `main`, without being tracked against a
  remote branch.
* Branch names are succinct. Folder prefixes are used only for release branches.
* Commits are atomic.
* Branches are merged using GitHub's squash commits option.
