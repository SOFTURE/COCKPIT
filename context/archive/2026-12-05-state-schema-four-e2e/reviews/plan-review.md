# Plan review: state-schema-four-e2e

Verdict: approve (auto).

- The fixture lives in its own repository only this test watches, so no other spec's counts change (inbox specs filter
  by project).
- Finding (suggestion, accepted): assert the absence of the pending entry inside the scoped row list, not with a page-wide
  text locator (the `softure/shown-locators` lint rule bans unscoped text locators during streaming).
