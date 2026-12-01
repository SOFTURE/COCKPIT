# Research: item-id-column-alignment

## Where the crooked line comes from
- `src/project-page/project-page-sections.tsx`, `RoadmapItemRow`: the `ListEntry` title is an inline flex of
  `ItemIdBadge` + outcome; the detail line (status detail, since, "Open the change") goes in `ListEntry`'s `details`
  slot, which starts at the row's left edge, i.e. under the ID badge.
- `src/roadmap/roadmap-view.tsx`, `ItemRow`: already a two-column grid (`grid-cols-[auto_minmax(0,1fr)]`, ID column
  `w-16`, lines `col-start-2`), written inline. Its status detail and outcome line up with the title.
- `ItemIdBadge` is the only ID-tag component; it is used in exactly these two rows (`grep ItemIdBadge`).

## Risks
- `w-16` fixes the ID column at 64 px; a longer ID (`RMA-12`, `CMP-120`) in a mono font can be wider and would
  overlap the text. `min-w-16` keeps short IDs aligned across rows and never overlaps.
- e2e: `expect-list-entry-rows.ts` requires one `ListEntry` per item (still true); `project-page.spec.ts` finds the
  link by role and name (unchanged).

## Reuse
- No `@softure-ai/*` primitive for an ID column; the rule is app-specific, so it becomes a COCKPIT shell component.
