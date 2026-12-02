// What `get_plan_board` answers (PL-4): the Board as its page shows it, built by the page's own loader
// (`buildPlanBoard` over the scan's stored reads and the owner's picks), column by column, each column with its roadmap
// groups and their items. An assistant may narrow it to one watched project, one project group, or both.
import { err, ok, type Result } from "@softure-ai/core";
import type { Overview, OverviewRow } from "../overview/build-overview.ts";
import type { PlanBoard, PlanCard, PlanGroupFilter, PlanRoadmapGroup } from "../plan/build-plan-board.ts";
import type { PlanColumn } from "../plan/place-plan-item.ts";
import type { ProjectLookupError } from "./answers.ts";
import { findProjectRow, getRoadmapPageUrl, newestReadAt } from "./roadmap-reads.ts";

export type PlanBoardLookupError = ProjectLookupError | "mcp.group_unknown";

/** One of the owner's project groups, as the board's group picker lists it. */
export interface PlanGroupOption {
  readonly id: number;
  readonly name: string;
}

/** The group named `name` (trimmed, any letter case), or why there is none. */
export function findPlanGroup(groups: readonly PlanGroupOption[], name: string): Result<PlanGroupOption, "mcp.group_unknown"> {
  const wanted = name.trim().toLocaleLowerCase();
  const group = groups.find((candidate) => candidate.name.trim().toLocaleLowerCase() === wanted);
  return group === undefined ? err("mcp.group_unknown") : ok(group);
}

export interface PlanBoardFilterInput {
  readonly overview: Overview;
  readonly groups: readonly PlanGroupOption[];
  /** Only this watched project (`owner/name`, any letter case). */
  readonly project?: string | undefined;
  /** Only the projects of this group, by its name. */
  readonly group?: string | undefined;
}

export interface PlanBoardFilter {
  readonly row: OverviewRow | null;
  readonly group: PlanGroupOption | null;
  /** The filter the board's loader takes: the group, or every project. */
  readonly filter: PlanGroupFilter;
}

/** The project and the group an assistant asked for, resolved before the board is read. */
export function resolvePlanBoardFilter({ overview, groups, project, group }: PlanBoardFilterInput): Result<PlanBoardFilter, PlanBoardLookupError> {
  let row: OverviewRow | null = null;
  if (project !== undefined) {
    const found = findProjectRow(overview, project);
    if (!found.ok) {
      return found;
    }
    row = found.value;
  }
  if (group === undefined) {
    return ok({ row, group: null, filter: { kind: "all" } });
  }
  const found = findPlanGroup(groups, group);
  return found.ok ? ok({ row, group: found.value, filter: { kind: "group", id: found.value.id } }) : found;
}

/** The item on its roadmap page, as the card's details link to it. */
export function getPlanItemUrl(appOrigin: string, fullName: string, slug: string, itemId: string): string {
  return `${getRoadmapPageUrl(appOrigin, fullName, slug)}#item-${itemId}`;
}

function toItem(card: PlanCard, group: PlanRoadmapGroup, appOrigin: string) {
  return {
    id: card.id,
    outcome: card.outcome,
    status: card.status,
    stage: card.stage,
    blocked: card.isBlocked,
    blockedReason: card.blockedReason,
    waitsForDeploy: card.waitsForDeploy,
    prerequisites: card.prerequisites,
    issue: card.issue === null ? null : { number: card.issue.number, url: card.issue.url },
    itemUrl: getPlanItemUrl(appOrigin, group.projectName, group.slug, card.id),
  };
}

function toRoadmap(group: PlanRoadmapGroup, appOrigin: string) {
  return {
    project: group.projectName,
    slug: group.slug,
    title: group.title,
    kind: group.kind,
    done: group.done,
    total: group.total,
    pageUrl: getRoadmapPageUrl(appOrigin, group.projectName, group.slug),
    items: group.cards.map((card) => toItem(card, group, appOrigin)),
  };
}

export interface PlanBoardAnswerInput {
  readonly board: PlanBoard;
  readonly overview: Overview;
  readonly appOrigin: string;
  /** Each column's name in the app's locale (`plan.columns`). */
  readonly columnTitles: Readonly<Record<PlanColumn, string>>;
  /** The resolved filter (`resolvePlanBoardFilter`). */
  readonly selection: PlanBoardFilter;
  /** The owner's project groups, named in the answer so an assistant can narrow by one. */
  readonly groups: readonly PlanGroupOption[];
}

/** Which overview rows the answer covers: the project, else the group's projects, else every project. */
function getShownRows(overview: Overview, selection: PlanBoardFilter): readonly OverviewRow[] {
  if (selection.row !== null) {
    return [selection.row];
  }
  const group = selection.group;
  return group === null ? overview.rows : overview.rows.filter((row) => row.groupId === group.id);
}

/** The board column by column, in the page's order; every column is listed, an empty one with no roadmaps. */
export function toPlanBoardAnswer({ board, overview, appOrigin, columnTitles, selection, groups }: PlanBoardAnswerInput) {
  const projectKey = selection.row?.key ?? null;
  const isShown = (key: string) => projectKey === null || key === projectKey;
  return {
    readAt: newestReadAt(getShownRows(overview, selection)),
    filter: { project: selection.row?.fullName ?? null, group: selection.group?.name ?? null },
    groups: groups.map((group) => group.name),
    columns: board.columns.map((column) => {
      const groups = column.groups.filter((group) => isShown(group.projectKey));
      return {
        column: column.key,
        title: columnTitles[column.key],
        count: groups.reduce((sum, group) => sum + group.cards.length, 0),
        roadmaps: groups.map((group) => toRoadmap(group, appOrigin)),
      };
    }),
    notReadable: board.unreadable.filter((project) => isShown(project.key)).map((project) => project.fullName),
  };
}
