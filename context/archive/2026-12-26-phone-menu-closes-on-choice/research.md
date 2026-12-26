# Research: phone-menu-closes-on-choice

- **Cause:** the theme's `Sidebar` draws the phone menu as a controlled `Sheet` (`openMobile`). Nothing sets it to false on a
  link press, and the app layout with the sidebar stays mounted across a navigation, so the sheet stays open.
- **History:** since theme-notion 0.65.0 an open window owns one history entry. Since 0.65.2 a window closed within a second
  of a link press keeps that entry and Back steps over it, so closing the sheet from the link is safe.
- **Where:** `src/shell/app-sidebar.tsx` has the only two kinds of menu links, both `AppLink`. `next/link` calls `onNavigate`
  only for a navigation in this tab, never for a link opened in a new one.
- **Left in the theme:** a link to the current address keeps the sheet's entry although no page is pushed over it, so one
  Back stays on the page. Preventing the navigation does not help, as the theme reads the click itself. Filed as SOFTURE/AI#2075,
  with the proposal that `Sidebar` closes its sheet by itself.
