# Implementation review: monitoring-alert-states

Reviewed 2026-12-02 against plan.md, change.md and the roadmap's binding tab spec. Mode: autonomous.

## Checks
- Plan drift: none. Every Phase 1 and 2 step is in the diff; the logs routes keep their checks and order (their tests
  are unchanged and green), the three route files share one project-key lookup.
- Spec: every rule of the folder the health read resolved, state firing / error / pending / no data / normal, firing
  first, since when, up to 10 state changes over 30 days, a refused history keeps the row, the folder's alert list
  link, 60 s visible refresh, Grafana read only by the route, code-only failures, empty and no-folder states, copy in
  en and pl, fictional fixtures.
- Security: session first, watched project before any read, the token stays on the server (unit test asserts it is not
  in the answer), failures carry codes only.
- Tests: unit for state mapping, the most severe state, since-when and its fallbacks, history frames (sorted, limit,
  JSON text lines, reason-only changes dropped, invalid frames), the history URL, order, the folder filter, refused
  history, every failure code, the route checks. e2e: order and states, since, history opened, refused and empty
  history, the Grafana link, refresh on Playwright's clock, no folder, layout at 1280/390, the route without a session;
  web-first assertions and `expectLayout` only.
- Evidence inspected at 1280/390 in light and dark: badges in their tones in the right column on desktop and under
  the summary on a phone (the theme's FoldRow standard), the history table readable, no sideways scroll.

## Findings
- F-1 (suggestion, accepted as is): an empty folder cannot be reached in e2e (health needs a rule to resolve a
  folder); the empty state is the same `EmptyState` part as the other sections and its branch is trivial.
- F-2 (suggestion, accepted as is): one history request per rule every minute; folders hold a handful of rules and
  each request is bounded (limit 10).

## Decisions (auto)
- F-1 and F-2 left as is.
