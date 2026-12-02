// The tabs of a project's page (CT-5): Error first while the project is broken (RP-1), Waiting, Roadmaps, Changes,
// Routines (CT-10), Production when health or deploy reports, Monitoring while Grafana is configured (MON-1), and
// Settings (CT-31) last for an admin, without a counter, each a link that keeps the shown tab in the address. The shown tab is the requested one when it is available,
// otherwise Error while the project is broken, else Waiting, whatever the other tabs hold (CT-29).
import { pickTab, tabHref } from "../shell/pick-tab.ts";

export const PROJECT_TAB_KEYS = ["error", "waiting", "roadmaps", "changes", "routines", "production", "monitoring", "settings"] as const;

export type ProjectTabKey = (typeof PROJECT_TAB_KEYS)[number];

export interface ProjectTabsInput {
  /** The project page's path, without a query. */
  readonly basePath: string;
  /** The `tab` query parameter as the address carries it. */
  readonly requested: string | undefined;
  /** Why the project is broken (the overview's reasons); none hides the Error tab. */
  readonly brokenReasons: number;
  readonly entries: number;
  /** The active roadmap (0 or 1) plus the queued ones; null when no state was read. */
  readonly roadmaps: number | null;
  /** The open changes; null when no state was read. */
  readonly changes: number | null;
  /** The project's routines; Routines is always shown. */
  readonly routines: number;
  readonly hasProduction: boolean;
  /** Monitoring (MON-1) exists only while Grafana is configured; its data is read live by the tab itself. */
  readonly hasMonitoring: boolean;
  /** Settings (the project's group) is the admin's; a teammate gets no Settings tab. */
  readonly hasSettings: boolean;
}

export interface ProjectTab {
  readonly key: ProjectTabKey;
  /** Undefined when the tab shows no counter. */
  readonly count: number | undefined;
  readonly href: string;
}

export interface ProjectTabs {
  readonly tabs: readonly ProjectTab[];
  readonly current: ProjectTabKey;
}

export function buildProjectTabs(input: ProjectTabsInput): ProjectTabs {
  const tab = (key: ProjectTabKey, count: number | undefined): ProjectTab => ({ key, count, href: tabHref(input.basePath, key) });
  const isBroken = input.brokenReasons > 0;
  const tabs = [
    ...(isBroken ? [tab("error", input.brokenReasons)] : []),
    tab("waiting", input.entries),
    tab("roadmaps", input.roadmaps ?? undefined),
    tab("changes", input.changes ?? undefined),
    tab("routines", input.routines),
    ...(input.hasProduction ? [tab("production", undefined)] : []),
    ...(input.hasMonitoring ? [tab("monitoring", undefined)] : []),
    ...(input.hasSettings ? [tab("settings", undefined)] : []),
  ];
  return { tabs, current: pickTab(tabs.map((candidate) => candidate.key), input.requested, isBroken ? "error" : "waiting") };
}
