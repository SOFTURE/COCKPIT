---
change_id: orange-app-icon
title: "The app icon is orange, also when iOS shows dark icons"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-0gucs0
created: 2026-12-26
updated: 2026-12-26
archived_at: 2026-12-26
---

## Intent
COCKPIT's tab and home screen icons carry a colour of their own, orange (`#EA580C`), so the app is told apart from others
on a phone in light and in dark mode. The gauge glyph stays.

## Context
Cockpit issue #403 (the owner's word). The icons used the theme's blue, like every app on the same theme, and iOS turned
them into a white glyph on black in dark mode.

## Constraints
- Light: a white glyph on the brand colour. Dark: the glyph in a lighter brand shade (such as `#FB923C`) on a dark ground,
  never white on black. Contrast of at least 4.5:1 in both.
- `theme_color` follows the brand only if it suits the current look; the screens are not redesigned.
- No release and no deploy: the change rides the next release the owner orders.

## Notes
- Frame skipped: the owner decided the colour and the outcome.
- Archived 2026-12-26: both icons are orange, and the home screen icon uses the dark variant everywhere.

## Decisions (auto)
- The home screen icon is an orange gauge on a dark ground in light mode too: iOS takes one image for both modes, and #403
  asks for the one that stays coloured.
- The ground of the tab icon is `#CB4C0A`, a darker shade of `#EA580C`, because white on `#EA580C` has a contrast of 3.56:1.
- No manifest and no `maskable` icons: there are none to recolour, and adding them would make the app installable.
- No `theme-color`: the screens are neutral with blue actions, and an orange browser bar would not suit them.

## Done
The tab icon is a white gauge on orange, the home screen icon an orange gauge on a dark ground. It reaches production with
the next release, on the owner's word. A phone shows it once the app is removed from the home screen and added again.
