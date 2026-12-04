// The grouped tabs of a page that lists projects by the owner's groups (BD-4): one tab per group, and inside the
// chosen group one tab per project, named without its `owner/` prefix; each tab carries a status, a group's status is
// its worst project's. The shown group and project live in the address (`?group=<id | none>&project=<owner/name>`).
import type { TabBarStatusTone } from "@softure-ai/theme-notion";
import type { ProjectGroupSection } from "../projects/group-projects.ts";

/** A tab's state: all good, something needs the owner's attention, or no data. */
export type TabStatus = "ok" | "attention" | "unknown";

/** The group key of "No group" in the address. */
export const NO_GROUP_KEY = "none";

/** The theme's tone per status: a green check, an orange mark, a neutral hollow mark. */
export const TAB_STATUS_TONES: Readonly<Record<TabStatus, TabBarStatusTone>> = {
  ok: "success",
  attention: "warning",
  unknown: "neutral",
};

/** A group's status from its projects': attention wins, else ok if any project is ok, else unknown (also when empty). */
export function getGroupTabStatus(statuses: readonly TabStatus[]): TabStatus {
  if (statuses.includes("attention")) {
    return "attention";
  }
  return statuses.includes("ok") ? "ok" : "unknown";
}

/** A project's tab label: its repository name without the `owner/` prefix. */
export function getProjectTabLabel(fullName: string): string {
  const slash = fullName.indexOf("/");
  return slash === -1 ? fullName : fullName.slice(slash + 1);
}

export interface GroupedTabProject {
  readonly fullName: string;
}

export interface GroupTab {
  readonly key: string;
  /** The group's name; null for "No group", whose label comes from the messages. */
  readonly name: string | null;
  readonly href: string;
  readonly count: number;
  readonly status: TabStatus;
}

export interface ProjectTab {
  /** The project's full name. */
  readonly key: string;
  readonly label: string;
  readonly href: string;
  readonly status: TabStatus;
}

export interface GroupedTabs<P> {
  readonly groups: readonly GroupTab[];
  /** Null only when there are no groups at all. */
  readonly currentGroup: string | null;
  /** The chosen group's projects, in the caller's order. */
  readonly projects: readonly ProjectTab[];
  /** Null when no project is chosen. */
  readonly currentProject: P | null;
  /** The statuses of the chosen group's projects, for its summary. */
  readonly projectStatuses: readonly TabStatus[];
}

export interface BuildGroupedTabsInput<P> {
  /** The page's path, without a query. */
  readonly basePath: string;
  /** From `groupProjects`: groups in the owner's order, No group last. */
  readonly sections: readonly ProjectGroupSection<P>[];
  /** The `group` and `project` query parameters as the address carries them. */
  readonly requestedGroup: string | undefined;
  readonly requestedProject: string | undefined;
  readonly getStatus: (project: P) => TabStatus;
}

function getGroupKey(section: ProjectGroupSection<unknown>): string {
  return section.group === null ? NO_GROUP_KEY : String(section.group.id);
}

function groupHref(basePath: string, key: string): string {
  return `${basePath}?group=${encodeURIComponent(key)}`;
}

/**
 * The tabs and the chosen group and project. The requested group, else the group that holds the requested project,
 * else the first group; the requested project only when the chosen group holds it.
 */
export function buildGroupedTabs<P extends GroupedTabProject>({ basePath, sections, requestedGroup, requestedProject, getStatus }: BuildGroupedTabsInput<P>): GroupedTabs<P> {
  const byKey = new Map(sections.map((section) => [getGroupKey(section), section]));
  const holding = sections.find((section) => section.projects.some((project) => project.fullName === requestedProject));
  const chosen = (requestedGroup === undefined ? undefined : byKey.get(requestedGroup)) ?? (requestedGroup === undefined ? holding : undefined) ?? sections[0];
  const groups = sections.map((section) => {
    const key = getGroupKey(section);
    return {
      key,
      name: section.group?.name ?? null,
      href: groupHref(basePath, key),
      count: section.projects.length,
      status: getGroupTabStatus(section.projects.map(getStatus)),
    };
  });
  if (chosen === undefined) {
    return { groups, currentGroup: null, projects: [], currentProject: null, projectStatuses: [] };
  }
  const chosenKey = getGroupKey(chosen);
  const projects = chosen.projects.map((project) => ({
    key: project.fullName,
    label: getProjectTabLabel(project.fullName),
    href: `${groupHref(basePath, chosenKey)}&project=${encodeURIComponent(project.fullName)}`,
    status: getStatus(project),
  }));
  return {
    groups,
    currentGroup: chosenKey,
    projects,
    currentProject: chosen.projects.find((project) => project.fullName === requestedProject) ?? null,
    projectStatuses: projects.map((project) => project.status),
  };
}
