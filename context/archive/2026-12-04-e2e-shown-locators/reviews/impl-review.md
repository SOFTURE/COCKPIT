# Implementation review: e2e-shown-locators

Verdict: approve (auto).

- Plan drift: none. `shown(locator)` in `e2e/test.ts` intersects the locator with `:not([hidden] *)`; every page-level
  `locator`/`getByText`/`getByLabel`/`getByPlaceholder` call in the suite goes through it; the Board helpers from #279
  moved to it (the `SHOWN` suffix is gone).
- Lint: `cockpit/shown-page-locator` (`eslint/shown-page-locator.mjs`) uses the receiver's type, so `current`,
  `target` and other page names are caught; `has`/`hasNot` options are exempt (relative to an already scoped parent).
  Its autofix wraps the call; a missing import is caught by typecheck.
- Finding (suggestion, accepted): a local variable named `shown` in answer.spec.ts shadowed the helper; renamed to
  `openDialog`.
- Finding (suggestion, deferred): the rule has no RuleTester unit test (typed rule tests need a tsconfig fixture); the
  probe in Progress 1.1 is the evidence. Ownership of helper and rule belongs in `@softure-ai/testing`: SOFTURE/AI#1661.
- No retry, timeout or skip added. Tests: 3 fresh full e2e runs green at 4 workers.
