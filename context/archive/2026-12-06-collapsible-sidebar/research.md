# Research: collapsible-sidebar

## Today
- `src/shell/app-shell.tsx` wraps the app in the theme's `SidebarProvider` (uncontrolled, `defaultOpen` true) and puts
  a `SidebarTrigger` ("Toggle sidebar") in the header bar on phones only (`md:hidden`).
- `src/shell/app-sidebar.tsx` renders `Sidebar collapsible="offcanvas"`: header (product name), the Main list
  (`NAVIGATION`, icon + label, inbox badge), one `SidebarGroup` per project group, footer (signed-in line, Log out).
- `app/(app)/layout.tsx` is already dynamic (`requireUser`), so reading a cookie there costs nothing new.

## The theme (0.54.0, `dist/ui/sidebar.js`)
- `SidebarProvider` keeps `open`, writes `sidebar_state=<bool>` (path `/`, 7 days) on every change of an uncontrolled
  sidebar, and toggles on Ctrl/⌘+B. The cookie name is not exported.
- `collapsible="icon"`: width `--sidebar-width-icon` (3rem); `SidebarMenuButton` becomes `size-8`, `tooltip` shows
  only while collapsed on a desktop; `SidebarGroupLabel` fades out; `SidebarMenuBadge` and `SidebarMenuAction` hide.
- `SidebarTrigger` (button, `PanelLeft` icon, `label` prop as the accessible name) calls `toggleSidebar`.
- No ready collapse toggle: the other app that folds its menu has a local `AppSidebarCollapseToggle` (Button +
  `useSidebar`, `PanelLeftClose`/`PanelLeftOpen`, labels "collapse"/"expand", hidden on a phone) and a local cookie
  reader. Filed as SOFTURE/AI#1676.

## e2e
- Phone specs open the sheet with the header's "Toggle sidebar" (`sidebar-footer.spec.ts` and others): unchanged.
- Specs must import from `e2e/test.ts`, wrap page locators in `shown()`, read boxes through `expectLayout`
  (`e2e/expect-layout.ts`) or inside `toPass`.

## Risks
- Project rows have no icon of their own (a status icon only when a scan has read them), so folded they would be blank
  squares: hide the project groups while folded.
