// The board (PL-1): every item of every watched project's active and queued roadmaps, in five columns. In each column
// the cards sit under their roadmap (project · roadmap), roadmaps in overview order (the projects' order, then the
// active roadmap and the queued ones in the state's order). Next (PL-2) is the exception: it holds the owner's picks in
// the owner's order across projects, so its groups are the consecutive runs of one roadmap in that order. Built from
// the scan's stored reads only: the state and the last good list of cockpit issues (for open promotions). A project
// whose state does not read shows no cards and is named apart.
import { z } from "zod";
import { LATER_ROADMAP_SLUG } from "../forge/issues.ts";
import { ACTIVE_ROADMAP_SLUG } from "../roadmap/build-roadmap-view.ts";
import { parseStatus } from "../roadmap/parse-roadmap.ts";
import { findOpenPromotions, findPromotion, type OpenPromotion } from "../roadmap/promote-roadmap.ts";
import { parseProjectState, type ProjectState } from "../state/state-schema.ts";
import { getStatusKeyword, PLAN_COLUMNS, placePlanItem, type PlanColumn } from "./place-plan-item.ts";

/** `later` is the roadmap the owner put off (WORKFLOW §5.1): a queued roadmap shown as put off. */
export type PlanRoadmapKind = "active" | "queued" | "later";

export interface PlanIssue {
  readonly number: number;
  readonly url: string;
}

export interface PlanCard {
  readonly id: string;
  readonly outcome: string | null;
  /** The status keyword (`blocked`, `in_progress`, …). */
  readonly status: string;
  /** The stage while in progress (`implement 1/2`), from the state or the status's parentheses. */
  readonly stage: string | null;
  readonly isBlocked: boolean;
  /** Why it is blocked, when the state says. */
  readonly blockedReason: string | null;
  readonly prerequisites: readonly string[];
  /** The open promotion issue of this item or of its whole roadmap. */
  readonly issue: PlanIssue | null;
}

export interface PlanRoadmapGroup {
  readonly projectKey: string;
  readonly projectName: string;
  readonly slug: string;
  readonly title: string;
  readonly kind: PlanRoadmapKind;
  readonly done: number;
  readonly total: number;
  readonly cards: readonly PlanCard[];
}

export interface PlanBoardColumn {
  readonly key: PlanColumn;
  readonly count: number;
  readonly groups: readonly PlanRoadmapGroup[];
}

export interface PlanBoardProject {
  readonly key: string;
  readonly fullName: string;
}

export interface PlanBoard {
  readonly columns: readonly PlanBoardColumn[];
  /** Projects shown by the filter whose state does not read: no cards, one quiet line each. */
  readonly unreadable: readonly PlanBoardProject[];
}

export type PlanGroupFilter = { readonly kind: "all" } | { readonly kind: "group"; readonly id: number } | { readonly kind: "none" };

export interface PlanProject {
  readonly key: string;
  readonly fullName: string;
  /** The owner's group; null for No group. */
  readonly groupId: number | null;
}

export interface PlanRead {
  readonly key: string;
  readonly state: unknown;
  readonly issues: unknown;
}

export interface BuildPlanBoardInput {
  /** The watched projects in overview order. */
  readonly projects: readonly PlanProject[];
  readonly reads: readonly PlanRead[];
  readonly filter: PlanGroupFilter;
  /** The owner's picks as `planPickKey` values, in the owner's order (PL-2). */
  readonly picks?: readonly string[];
}

const storedIssueSchema = z.object({
  number: z.number(), state: z.enum(["open", "closed"]), body: z.string(), url: z.string(),
  title: z.string().default(""),
  createdAt: z.string().default(""),
  closedAt: z.string().nullable().default(null),
});

/** One pick's identity: the project, the roadmap and the item. */
export function planPickKey(projectKey: string, slug: string, itemId: string): string {
  return `${projectKey}|${slug}|${itemId}`;
}

export function isShownByFilter(groupId: number | null, filter: PlanGroupFilter): boolean {
  if (filter.kind === "all") {
    return true;
  }
  return filter.kind === "none" ? groupId === null : groupId === filter.id;
}

function getPromotions(issues: unknown): OpenPromotion[] {
  const list = z.array(z.unknown()).safeParse(issues);
  if (!list.success) {
    return [];
  }
  const parsed = list.data.flatMap((value) => {
    const issue = storedIssueSchema.safeParse(value);
    return issue.success ? [issue.data] : [];
  });
  return findOpenPromotions(parsed);
}

function getState(read: PlanRead | undefined): ProjectState | null {
  if (read === undefined || read.state === null || read.state === undefined) {
    return null;
  }
  const parsed = parseProjectState(read.state);
  return parsed.ok ? parsed.value : null;
}

export interface RoadmapSource {
  readonly slug: string;
  readonly title: string;
  readonly kind: PlanRoadmapKind;
  readonly isActive: boolean;
  readonly done: number;
  readonly total: number;
  readonly items: readonly { readonly id: string; readonly outcome: string | null; readonly status: string; readonly stage: string | null; readonly detail: string | null; readonly prerequisites: readonly string[] }[];
}

function getRoadmaps(state: ProjectState): RoadmapSource[] {
  const roadmaps: RoadmapSource[] = [];
  const active = state.active_roadmap;
  if (active !== null) {
    const slug = active.slug ?? ACTIVE_ROADMAP_SLUG;
    roadmaps.push({ slug, title: active.title ?? slug, kind: "active", isActive: true, done: active.done, total: active.total, items: active.items });
  }
  for (const queued of state.queued) {
    roadmaps.push({
      slug: queued.slug,
      title: queued.title ?? queued.slug,
      kind: queued.slug === LATER_ROADMAP_SLUG ? "later" : "queued",
      isActive: false,
      done: queued.done,
      total: queued.total,
      items: queued.items.map((item) => ({ ...item, stage: null, detail: null, prerequisites: [] })),
    });
  }
  return roadmaps;
}

function toCard(item: RoadmapSource["items"][number], issue: PlanIssue | null): PlanCard {
  const parsed = parseStatus(item.status);
  const keyword = getStatusKeyword(item.status);
  const isBlocked = keyword === "blocked";
  const isActive = keyword === "in_progress" || keyword === "ready_to_merge";
  return {
    id: item.id,
    outcome: item.outcome,
    status: keyword,
    stage: isActive ? (item.stage ?? parsed.detail ?? item.detail) : null,
    isBlocked,
    blockedReason: isBlocked ? (parsed.detail ?? item.detail) : null,
    prerequisites: item.prerequisites,
    issue,
  };
}

/** One item of a readable project with the column it sits in (null: not shown). */
export interface PlacedItem {
  readonly item: RoadmapSource["items"][number];
  readonly column: PlanColumn | null;
  readonly card: PlanCard;
}

export interface PlacedRoadmap {
  readonly roadmap: RoadmapSource;
  readonly items: readonly PlacedItem[];
}

/** Places every item of one project's stored read, roadmap by roadmap; null when its state does not read. */
export function placeProjectItems(read: PlanRead | undefined, projectKey: string, picks: ReadonlySet<string>): PlacedRoadmap[] | null {
  const state = getState(read);
  if (state === null) {
    return null;
  }
  const promotions = getPromotions(read?.issues);
  return getRoadmaps(state).map((roadmap) => {
    const roadmapPromotion = findPromotion(promotions, roadmap.slug, null);
    return {
      roadmap,
      items: roadmap.items.map((item) => {
        const promotion = roadmap.isActive ? null : (findPromotion(promotions, roadmap.slug, item.id) ?? roadmapPromotion);
        const column = placePlanItem({
          kind: roadmap.isActive ? "active" : "queued",
          status: item.status,
          hasPromotion: promotion !== null,
          isPicked: picks.has(planPickKey(projectKey, roadmap.slug, item.id)),
        });
        const issue = promotion === null || column !== "sent" ? null : { number: promotion.number, url: promotion.url };
        return { item, column, card: toCard(item, issue) };
      }),
    };
  });
}

function toGroup(project: PlanProject, roadmap: RoadmapSource, cards: PlanCard[]): PlanRoadmapGroup {
  return {
    projectKey: project.key,
    projectName: project.fullName,
    slug: roadmap.slug,
    title: roadmap.title,
    kind: roadmap.kind,
    done: roadmap.done,
    total: roadmap.total,
    cards,
  };
}

interface PickedEntry {
  readonly order: number;
  readonly project: PlanProject;
  readonly roadmap: RoadmapSource;
  readonly card: PlanCard;
}

/** Next's groups: the picks in the owner's order, one group per consecutive run of the same roadmap. */
function groupPicked(entries: readonly PickedEntry[]): PlanRoadmapGroup[] {
  const sorted = [...entries].sort((left, right) => left.order - right.order);
  const runs: { readonly first: PickedEntry; readonly cards: PlanCard[] }[] = [];
  for (const entry of sorted) {
    const last = runs.at(-1);
    if (last !== undefined && last.first.project.key === entry.project.key && last.first.roadmap.slug === entry.roadmap.slug) {
      last.cards.push(entry.card);
    } else {
      runs.push({ first: entry, cards: [entry.card] });
    }
  }
  return runs.map(({ first, cards }) => toGroup(first.project, first.roadmap, cards));
}

export function buildPlanBoard({ projects, reads, filter, picks = [] }: BuildPlanBoardInput): PlanBoard {
  const readsByKey = new Map(reads.map((read) => [read.key, read]));
  const pickOrder = new Map(picks.map((key, index) => [key, index]));
  const pickSet = new Set(picks);
  const groups = new Map<PlanColumn, PlanRoadmapGroup[]>(PLAN_COLUMNS.map((column) => [column, []]));
  const picked: PickedEntry[] = [];
  const unreadable: PlanBoardProject[] = [];
  for (const project of projects) {
    if (!isShownByFilter(project.groupId, filter)) {
      continue;
    }
    const placed = placeProjectItems(readsByKey.get(project.key), project.key, pickSet);
    if (placed === null) {
      unreadable.push({ key: project.key, fullName: project.fullName });
      continue;
    }
    for (const { roadmap, items } of placed) {
      const byColumn = new Map<PlanColumn, PlanCard[]>();
      for (const { item, column, card } of items) {
        if (column === "next") {
          picked.push({ order: pickOrder.get(planPickKey(project.key, roadmap.slug, item.id)) ?? 0, project, roadmap, card });
        } else if (column !== null) {
          const cards = byColumn.get(column);
          if (cards === undefined) {
            byColumn.set(column, [card]);
          } else {
            cards.push(card);
          }
        }
      }
      for (const [column, cards] of byColumn) {
        groups.get(column)?.push(toGroup(project, roadmap, cards));
      }
    }
  }
  groups.set("next", groupPicked(picked));
  return {
    columns: PLAN_COLUMNS.map((key) => {
      const columnGroups = groups.get(key) ?? [];
      return { key, count: columnGroups.reduce((sum, group) => sum + group.cards.length, 0), groups: columnGroups };
    }),
    unreadable,
  };
}
