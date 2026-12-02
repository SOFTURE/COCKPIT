// The shell's main destinations, in sidebar order (FR-1, the brief's shell: Inbox, Projects, Settings; CV-1 adds
// Broadcast, PL-1 the Board (Plan) right after Inbox, CT-1 Packages, CT-2 Deploys, CT-37 Scheduled tasks after Broadcast; Actions, running a workflow, right under Broadcast).
export type NavigationKey = "inbox" | "plan" | "broadcast" | "actions" | "scheduled" | "projects" | "packages" | "deploys" | "settings";

export interface NavigationItem {
  readonly key: NavigationKey;
  readonly href: string;
}

export const NAVIGATION: readonly NavigationItem[] = [
  { key: "inbox", href: "/inbox" },
  { key: "plan", href: "/plan" },
  { key: "broadcast", href: "/broadcast" },
  { key: "actions", href: "/actions" },
  { key: "scheduled", href: "/scheduled" },
  { key: "projects", href: "/projects" },
  { key: "packages", href: "/packages" },
  { key: "deploys", href: "/deploys" },
  { key: "settings", href: "/settings" },
];

/** Whether `pathname` is the destination or a page below it. */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
