# Plan: compact-row-badges

## Approach
One shared component, `CompactBadges` (`src/shell/compact-badges.tsx`): it takes the row's badges as data (key, tone,
text, hint, `data-*`), shows the attention ones (warning, danger) in full and folds the rest into one `OK: N` summary.
The overview row passes its eight states to it instead of rendering them one by one.

## Decisions (auto)
- Fold by tone, not by badge kind: the colour already says "needs you" (warning, danger) or not.
- `OK: N` in both languages: the shortest wording the owner reads at a glance; the hint names the states.
- A single quiet state stays itself: `OK: 1` would hide a word for nothing.
- Folded states stay in the DOM visually hidden with their `data-*` attributes (screen readers; state reads in tests).
- The rollout to other badge clusters, when one appears, is its own roadmap item (owner's rule); none exists today.

## Phase 1: Shared component and the overview row (TDD)
- `src/shell/compact-badges.tsx`: `splitCompactBadges`, `getSummaryTone`, `CompactBadges`.
- `messages/en.ts`, `messages/pl.ts`: `compactBadges.summary` (`OK: {count}`), `compactBadges.foldedLabel`.
- `src/overview/overview-row.tsx`: `ShortBadges` builds the items and renders `CompactBadges`.
- Tests: `tests/shell/compact-badges.test.tsx`, `tests/overview/overview-badges.test.tsx`, the e2e specs above.

#### Done when
Gates green; e2e green; screenshots before and after at 1280 and 390 px, light and dark, inspected.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Shared component and the overview row

#### Automated
- [x] 1.1 Unit tests for `CompactBadges` and the overview row pass (25 tests) — db444f6
- [x] 1.2 Gates (typecheck, lint, test) pass (214 files, 1701 tests) — db444f6
- [x] 1.3 e2e suite passes, with the new assertions on the summary badge and the one-line row at 1280 px (overview, health, health-folder, ci-from-pull-request, polish locally; full suite in the pull request CI) — db444f6
- [x] 1.4 Screenshots before and after (1280, 390; light, dark) inspected: project files `cockpit/evidence/compact-row-badges/` (01-projects, 02-healthy-row, 03-row-open); a healthy row went from two lines of eight badges to one `OK: 7` badge — db444f6
