# Plan: collapsible-sidebar

## Approach
Switch the sidebar to the theme's `collapsible="icon"`, put the theme's `SidebarTrigger` at the end of the sidebar
header as the fold button (desktop only, named for what it does next), give every Main entry its tooltip, hide what
has no icon while folded, and read the theme's `sidebar_state` cookie in the app layout into `defaultOpen`.

## Decisions (auto)
- The fold button is the theme's `SidebarTrigger` with a state-dependent `label`, not a local component; the shared
  toggle is asked for in SOFTURE/AI#1676 and replaces it when it ships.
- Folded, the project groups hide (rows have no stable icon); the Projects entry of Main stays one click away.
- The footer hides while folded, as in the other app that folds its menu.
- The cookie name `sidebar_state` is a named constant beside its reader (`src/shell/sidebar-state.ts`) until the theme
  exports it (SOFTURE/AI#1676).

## Phase 1: Fold the menu (test-after)
- `src/shell/sidebar-state.ts`: `SIDEBAR_STATE_COOKIE`, `isSidebarOpenByDefault(value)`.
- `app/(app)/layout.tsx`: read the cookie, pass `isSidebarOpen` to `AppShell` → `SidebarProvider defaultOpen`.
- `src/shell/app-sidebar.tsx`: `collapsible="icon"`, header row with the fold button, tooltips, groups and footer
  hidden while folded.
- `messages/en.ts`, `messages/pl.ts`: `collapseSidebar`, `expandSidebar`.
- Tests: `src/shell/sidebar-state.test.ts`, `e2e/collapsible-sidebar.spec.ts`.

#### Done when
Gates and the full e2e suite pass; screenshots at 1280 and 390 in both themes look right.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Fold the menu

#### Automated
- [x] 1.1 Unit test of the cookie reader passes (`tests/shell/sidebar-state.test.ts`, `tests/shell/app-sidebar.test.tsx`) — 3715f8a
- [x] 1.2 e2e collapsible-sidebar.spec passes (desktop fold/unfold/reload, phone unchanged) — 3715f8a
- [x] 1.3 typecheck, lint, unit tests (1693 passed) and the full e2e suite (`--workers=4`: 215 passed, 1 skipped by design) pass — 3715f8a
- [x] 1.4 Screenshots folded/expanded at 1280 and 390, light and dark, inspected: `/mnt/project-files/cockpit/evidence/collapsible-sidebar/01-expanded-after-1280-light.webp`, `/mnt/project-files/cockpit/evidence/collapsible-sidebar/02-folded-after-1280-dark.webp` (8 files) — 3715f8a
