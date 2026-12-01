# Plan: project-row-badges-beside-name

## Approach
`FoldListRow` puts the name link and the badges in one wrapping flex line, the notes under it. Its `details` accept an
optional `tone` per row; the row wraps a toned value in a span with the theme's `TONE_TEXT[tone]` and `data-tone`.
`buildOverviewDetails` sets the tone of each state from the same functions the badges use.

## Key decisions
- The tone lives on the row, not inside each value builder, so every list on `FoldListRow` gets it the same way.
- The theme's `DetailRow` has no tone; COCKPIT composes it in its shared row and files the gap in SOFTURE/AI so the
  theme can carry it natively (SOFTURE/AI#1577).
- Rows with no state (queued, open changes, read time) carry no tone and stay in the default text colour.
- Wake tones move to an exported `getWakeTone` so the badge and the table share them.

## Phase 1: Badges beside the name, toned details (test-after)
- `src/shell/fold-list-row.tsx`, `src/overview/overview-row.tsx`, `src/routines/wake-chip.tsx`.
- Unit: `tests/overview/overview-badges.test.tsx`.
- e2e: `e2e/expect-fold-list-row.ts`, `e2e/overview.spec.ts`.
- Done when: gates green, e2e green on a production build, screenshots inspected.

## Progress

### Phase 1: Badges beside the name, toned details

#### Automated
- [x] 1.1 Shared row: name and badges on one line, toned detail values; overview details with tones (theme gap filed: SOFTURE/AI#1577)
- [x] 1.2 Unit tests for the layout markup and the tones (`tests/overview/overview-badges.test.tsx`, 11/11)
- [x] 1.3 e2e green on a production build: overview, ci-from-pull-request, drift, grouped-projects, grouped-other-lists, health, mcp, polish, project-page, scan-status-navigation (33/33)
- [x] 1.4 Screenshots at 1280 and 390, light and dark, inspected and stored as evidence (`cockpit/evidence/project-row-badges-beside-name/{10-overview-badges,11-overview,12-overview-open}-after-{1280,390}-{light,dark}.webp`)
- [x] 1.5 Gates green: typecheck, lint (language scan), test, doctor
