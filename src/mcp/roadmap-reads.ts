// What the roadmap read tools answer (CT-44): `list_roadmaps`, a short card per roadmap of every watched project from the
// scan's stored states only, and `get_roadmap`, one roadmap as the roadmap page's own loader reads it.
import { err, ok, type Result } from "@softure-ai/core";
import { parseRepositoryName } from "../forge/repository-name.ts";
import type { Overview, OverviewRow } from "../overview/build-overview.ts";
import { getRoadmapHref } from "../project-page/build-project-page.ts";
import { splitRoadmapTitle, type RoadmapView, type RoadmapViewItem } from "../roadmap/build-roadmap-view.ts";
import type { LoadedRoadmapView } from "../roadmap/load-roadmap-view.ts";
import { hasPromotableItems, isPromotableItem } from "../roadmap/promote-roadmap.ts";
import { summarizeRoadmaps, type RoadmapSummary } from "../roadmap/summarize-roadmap.ts";
import type { ProjectState } from "../state/state-schema.ts";
import type { ProjectLookupError } from "./answers.ts";

export type RoadmapLookupError = ProjectLookupError | "mcp.roadmap_unknown";

/** The key the size tally counts open items without a size under. */
export const UNSIZED = "unsized";
const SIZE_ORDER = ["XS", "S", "M", "L", "XL"];

/** The roadmap page in COCKPIT, as an address an assistant can hand the owner. */
export function getRoadmapPageUrl(appOrigin: string, fullName: string, slug: string): string {
  return new URL(getRoadmapHref(fullName, slug), appOrigin).toString();
}

/** The overview row of `owner/name` (any letter case), or why there is none. */
export function findProjectRow(overview: Overview, project: string): Result<OverviewRow, ProjectLookupError> {
  const name = parseRepositoryName(project.trim());
  if (!name.ok) {
    return err("mcp.project_invalid");
  }
  const row = overview.groups.flatMap((group) => group.rows).find((candidate) => candidate.key === name.value.key);
  return row === undefined ? err("mcp.project_unknown") : ok(row);
}

function toCard(summary: RoadmapSummary, fullName: string, appOrigin: string) {
  return {
    slug: summary.slug,
    kind: summary.kind,
    title: summary.title,
    status: summary.status,
    startCondition: summary.startCondition,
    done: summary.done,
    total: summary.total,
    openItems: summary.openItems,
    inProgress: summary.inProgress,
    blocked: summary.blocked,
    waitingForOwner: summary.waitingForOwner,
    nextItems: summary.nextItems,
    pageUrl: getRoadmapPageUrl(appOrigin, fullName, summary.slug),
  };
}

export interface RoadmapListInput {
  readonly overview: Overview;
  /** Each watched project's stored state by key; null when it has none or it no longer parses. */
  readonly states: ReadonlyMap<string, ProjectState | null>;
  readonly appOrigin: string;
  /** Only this project (`owner/name`, any letter case); every project when absent. */
  readonly project?: string | undefined;
  readonly includeDone: boolean;
}

/** The newest scan read among the rows, as ISO text; null when none was read. */
export function newestReadAt(rows: readonly OverviewRow[]): string | null {
  const times = rows.flatMap((row) => (row.readAt === null ? [] : [row.readAt.getTime()]));
  return times.length === 0 ? null : new Date(Math.max(...times)).toISOString();
}

/** Every watched project in the overview's order with a card per roadmap; `readAt` is the newest scan read listed. */
export function toRoadmapListAnswer(input: RoadmapListInput) {
  const { overview, states, appOrigin, project, includeDone } = input;
  let rows: readonly OverviewRow[] = overview.groups.flatMap((group) => group.rows);
  if (project !== undefined) {
    const row = findProjectRow(overview, project);
    if (!row.ok) {
      return row;
    }
    rows = [row.value];
  }
  return ok({
    readAt: newestReadAt(rows),
    projects: rows.map((row) => {
      const state = states.get(row.key) ?? null;
      return {
        project: row.fullName,
        readStatus: row.readStatus,
        roadmaps: state === null ? [] : summarizeRoadmaps(state, { includeDone, deployedAt: row.deployedAt }).map((summary) => toCard(summary, row.fullName, appOrigin)),
      };
    }),
  });
}

/** The open items per size (`{ "S": 2, "M": 1, "unsized": 0 }`); null when the view fell back and sizes are unknown. */
export function tallySizes(view: RoadmapView): Record<string, number> | null {
  if (view.fallback !== null) {
    return null;
  }
  const counts = new Map<string, number>();
  for (const item of view.items.filter(isPromotableItem)) {
    const size = item.size ?? UNSIZED;
    counts.set(size, (counts.get(size) ?? 0) + 1);
  }
  const rank = (size: string) => (size === UNSIZED ? SIZE_ORDER.length + 1 : SIZE_ORDER.includes(size) ? SIZE_ORDER.indexOf(size) : SIZE_ORDER.length);
  const sizes = [...counts.keys()].filter((size) => size !== UNSIZED).sort((left, right) => rank(left) - rank(right) || left.localeCompare(right));
  return Object.fromEntries([...sizes.map((size) => [size, counts.get(size) ?? 0] as const), [UNSIZED, counts.get(UNSIZED) ?? 0] as const]);
}

/** The roadmap's goal: its `Goal` paragraphs, else the subtitle of its heading or title. */
export function getRoadmapGoal(view: RoadmapView): string | null {
  return view.goal ?? splitRoadmapTitle(view.heading ?? "").subtitle ?? splitRoadmapTitle(view.title).subtitle;
}

function toItem(item: RoadmapViewItem) {
  return {
    id: item.id,
    title: item.title,
    outcome: item.outcome,
    status: item.status,
    stage: item.statusDetail,
    size: item.size,
    prerequisites: item.prerequisites,
    changeId: item.changeId,
    ownerStep: item.ownerStep,
  };
}

export interface RoadmapAnswerInput {
  /** The project as `owner/name`, as the overview names it. */
  readonly project: string;
  readonly loaded: LoadedRoadmapView;
  readonly appOrigin: string;
}

/** One roadmap as the roadmap page reads it. */
export function toRoadmapAnswer({ project, loaded, appOrigin }: RoadmapAnswerInput) {
  const { view, fileLink, promotions } = loaded;
  return {
    project,
    slug: view.slug,
    kind: view.kind,
    title: view.title,
    goal: getRoadmapGoal(view),
    orders: view.orders.map((order) => ({ label: order.label, note: order.note, text: order.text })),
    status: view.status,
    version: view.version,
    updated: view.updated,
    startCondition: view.startCondition,
    done: view.done,
    total: view.total,
    sizeTally: tallySizes(view),
    items: view.items.map(toItem),
    ownerChecks: view.checks.map((check) => ({ section: check.section, text: check.text, done: check.isDone })),
    openPromotions: promotions.map((promotion) => ({ item: promotion.marker.item, issueNumber: promotion.number, issueUrl: promotion.url })),
    promotable: hasPromotableItems(view),
    fallback: view.fallback,
    pageUrl: getRoadmapPageUrl(appOrigin, project, view.slug),
    fileUrl: fileLink,
  };
}
