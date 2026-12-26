# Plan: phone-menu-closes-on-choice

## Approach
One `SidebarLink` in `app-sidebar.tsx`, used by every link of the menu, calls the theme's `setOpenMobile(false)` from
`onNavigate`. No local handling of the theme's history entries.

## Phase 1: Close on choice

- Files: `src/shell/app-sidebar.tsx`, `e2e/phone-menu.spec.ts`, `CHANGELOG.md`.
- Mode: TDD; the e2e test fails on the unfixed build first.
- Done when: at 390 px a pressed link closes the menu, its page shows and one Back returns; the menu's other specs, typecheck,
  lint and unit tests are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Close on choice

#### Automated
- [x] 1.1 E2e test at 390 px, failing on the unfixed build (the sheet stays) and green after the fix — ee561170
- [x] 1.2 Every link of the menu closes the phone's sheet — ee561170
- [x] 1.3 Gates green: typecheck, lint, test, and the e2e specs that open the menu — ee561170
