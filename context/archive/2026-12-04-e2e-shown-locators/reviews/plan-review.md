# Plan review: e2e-shown-locators

Verdict: approve (auto).

- Finding (warning, accepted): the brief covers raw CSS locators only, but the measurement in research.md shows
  `getByText`, `getByLabel` and `getByPlaceholder` match the hidden copy too. The plan covers them; scope stays
  "page-level locators that can match hidden content".
- Finding (warning, accepted): a name-based lint ban (`page.locator`) misses helpers whose page parameter has another
  name. The plan uses the receiver's type.
- Finding (suggestion, accepted): proof with fresh full runs, not `--repeat-each` (the fake forge keeps state, see the
  e2e notes), at 4 workers as CI.
- Contract check: `shown` returns a `Locator`, so chained calls (`shown(page.locator(a)).locator(b)`) stay scoped and
  every existing helper signature is unchanged.
