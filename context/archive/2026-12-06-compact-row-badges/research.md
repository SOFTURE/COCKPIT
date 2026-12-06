# Research: compact-row-badges

## How it works today
- `src/overview/overview-row.tsx` → `ShortBadges` renders up to eight `ResultBadge`s (theme-notion) into
  `FoldListRow`'s `badges` slot (`src/shell/fold-list-row.tsx`, a wrapping flex line with `basis-64`).
- Tones come from `src/overview/describe-overview-badges.ts`, `src/status/state-colors.ts`, `HealthChip`
  (`src/adapters/observability/health-chip.tsx`) and `WakeChip` (`src/routines/wake-chip.tsx`).
- `ResultBadge` sets `data-slot=result-badge`, `data-tone`, a `title` (the children's text by default) and an icon by tone.
- The overview is the only `FoldListRow` with a badge cluster; other screens show one or two badges per row.

## Tests that read the badges
- Unit: `tests/overview/overview-badges.test.tsx` (badge texts, the row markup order).
- e2e: `e2e/overview.spec.ts`, `e2e/health.spec.ts`, `e2e/health-folder.spec.ts`, `e2e/ci-from-pull-request.spec.ts`
  read `[data-doctor]`, `[data-health]`, `[data-release]`, `[data-roadmap]`, `[data-run-chip]` inside a row; tones by
  `data-tone`. Folded states keep these attributes on a visually hidden element, so the state reads stay valid; the
  visual assertions on folded states move to the summary badge.

## SOFTURE modules
- `@softure-ai/theme-notion` has `ResultBadge` and `Badge`; nothing that folds a group of badges. The app composes one
  (`src/shell/compact-badges.tsx`); a generic "badge group" in the theme would be a gap for SOFTURE/AI if a second app
  needs it.

## Risks
- A screen reader must still hear every state: the folded ones stay in the DOM as `sr-only` text.
