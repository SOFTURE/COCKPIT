---
change_id: collapsible-sidebar
title: "The sidebar menu folds to a rail of icons on a desktop"
status: archived
roadmap_item: null
branch: claude/project-thread-m32hyd
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06
---

## Intent
On a desktop the owner folds the sidebar menu to a narrow rail of icons with one button at its top (or Ctrl/⌘+B), so
the page gets the width back, and unfolds it again the same way. The choice is kept on the device, and the first render
of every page already shows it.

## Context
- The owner's order in the project chat (2026-12-06): the menu can be collapsed so it takes no room on the screen, the
  same way as in another SOFTURE app that already has it; merge to master, no release, no deploy.
- The design system (`@softure-ai/theme-notion` 0.54.0) already has the folding sidebar (`collapsible="icon"`, the
  `sidebar_state` cookie, Ctrl/⌘+B, tooltips on menu buttons); the app today uses `collapsible="offcanvas"` and only
  opens the menu as a sheet on a phone.

## Constraints
- Build on the theme's sidebar; no local copy of a component the theme should ship (gap filed: SOFTURE/AI#1676).
- The phone keeps its sheet and the header's "Toggle sidebar" button unchanged.
- No release, tag, publish or deploy.

## Notes
- Frame skipped: the outcome is the owner's explicit order.

## Layout spec
- Expanded (default): unchanged, plus the fold button at the right end of the sidebar header row, beside "COCKPIT".
- Folded: the sidebar is the theme's icon width (3rem); the header shows only the unfold button; the Main list shows
  its icons, each naming itself in a tooltip; the project groups, the inbox count and the footer (signed-in line,
  Log out) step aside; the page's content starts right after the rail.
- Phone (< md): no fold button in the sheet; the header's menu button opens the sheet as before.

## Test requirements
- e2e: on a desktop the fold button folds the menu (rail width, Main icons visible, group labels and footer hidden),
  names itself "Expand menu", the page's heading moves left; a reload keeps it folded; unfolding restores the width.
- e2e: on a phone there is no fold button, and the sheet still opens from the header.
- Unit: the cookie value read into the first render (`false` folds, anything else expands).

## Summary
On a desktop the sidebar folds to the theme's rail of icons from a button at its header's end (or Ctrl/⌘+B) and
unfolds the same way; folded, the Main entries name themselves in tooltips and the project groups and the footer step
aside. The theme's `sidebar_state` cookie is read in the app layout, so a reload keeps the choice. The phone keeps its
sheet. The shared toggle is asked for in SOFTURE/AI#1676.

## Done
No owner step; rides the next release.
