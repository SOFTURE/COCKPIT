/**
 * The owner's choice of the desktop menu: expanded with names, or folded to a rail of icons. The design system's
 * `SidebarProvider` keeps it in this cookie itself; the app layout reads it so the first render already shows it.
 * The theme does not export the name yet (SOFTURE/AI#1676).
 */
export const SIDEBAR_STATE_COOKIE = "sidebar_state";

/** Whether a kept cookie value leaves the menu expanded: only `false` folds it; nothing kept or anything else expands. */
export function isSidebarOpenByDefault(value: string | undefined): boolean {
  return value !== "false";
}
