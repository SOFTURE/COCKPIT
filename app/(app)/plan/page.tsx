// The Board (PL-1): every item of every watched project's active and queued roadmaps in four columns (Backlog, Next,
// Sent, In progress; a done item leaves the board), grouped under their roadmap, so the owner decides what each project builds next: they move
// items from Backlog to Next and order Next (PL-2), and send Next's items to their projects (PL-3). The project group (`?group=`) and the column shown below 1280 px (`?column=`) are in the address.
import { requireUser } from "@softure-ai/auth/next";
import { Ban, CircleDot, Inbox, Send, Star, type LucideIcon } from "lucide-react";
import { fillMessage, getMessages } from "../../../messages/index.ts";
import config from "../../../softure.config.ts";
import { PLAN_COLUMNS, type PlanColumn } from "../../../src/plan/place-plan-item.ts";
import type { PlanBoard, PlanGroupFilter } from "../../../src/plan/build-plan-board.ts";
import { loadPlanBoard } from "../../../src/plan/load-plan-board.ts";
import { PlanBoardView } from "../../../src/plan/plan-board.tsx";
import { movePlanItemAction, pickPlanRoadmapAction, reorderPlanItemsAction, sendPlanPicksAction } from "./actions.ts";
import { createGroupCollator, sortGroups } from "../../../src/projects/group-projects.ts";
import { loadProjectGroups } from "../../../src/projects/load-project-groups.ts";
import { ALL_GROUPS, NO_GROUP, ProjectGroupFilter } from "../../../src/projects/project-group-filter.tsx";
import { PageLayout } from "../../../src/shell/page-layout.tsx";
import { PageTabs } from "../../../src/shell/page-tabs.tsx";
import { pickTab } from "../../../src/shell/pick-tab.ts";

const COLUMN_ICONS: Readonly<Record<PlanColumn, LucideIcon>> = { backlog: Inbox, next: Star, sent: Send, in_progress: CircleDot };

type Query = Readonly<Record<string, string | string[] | undefined>>;

function readParam(query: Query, name: string): string | undefined {
  const value = query[name];
  return typeof value === "string" ? value : undefined;
}

function toFilter(value: string, groupIds: ReadonlySet<number>): PlanGroupFilter {
  if (value === NO_GROUP) {
    return { kind: "none" };
  }
  const id = Number(value);
  return Number.isInteger(id) && groupIds.has(id) ? { kind: "group", id } : { kind: "all" };
}

function filterValue(filter: PlanGroupFilter): string {
  return filter.kind === "all" ? ALL_GROUPS : filter.kind === "none" ? NO_GROUP : String(filter.id);
}

function buildHref(params: { readonly group: string; readonly column?: PlanColumn }): string {
  const search = new URLSearchParams();
  if (params.group !== ALL_GROUPS) {
    search.set("group", params.group);
  }
  if (params.column !== undefined) {
    search.set("column", params.column);
  }
  const text = search.toString();
  return text === "" ? "/plan" : `/plan?${text}`;
}

/** Next when it holds cards, else Backlog. */
function getDefaultColumn(board: PlanBoard): PlanColumn {
  return (board.columns.find((column) => column.key === "next")?.count ?? 0) > 0 ? "next" : "backlog";
}

export default async function PlanPage({ searchParams }: { readonly searchParams: Promise<Query> }) {
  await requireUser();
  const messages = getMessages(config.locale);
  const copy = messages.plan;
  const [query, groups] = await Promise.all([searchParams, loadProjectGroups()]);
  const filter = toFilter(readParam(query, "group") ?? ALL_GROUPS, new Set(groups.map((group) => group.id)));
  const board = await loadPlanBoard(filter);
  const current = pickTab(PLAN_COLUMNS, readParam(query, "column"), getDefaultColumn(board));
  const group = filterValue(filter);
  const options = [
    { value: ALL_GROUPS, label: copy.filterAll, href: buildHref({ group: ALL_GROUPS, column: current }) },
    ...sortGroups(groups, { collator: createGroupCollator(config.locale) }).map((entry) => ({
      value: String(entry.id),
      label: entry.name,
      href: buildHref({ group: String(entry.id), column: current }),
    })),
    { value: NO_GROUP, label: copy.filterNoGroup, href: buildHref({ group: NO_GROUP, column: current }) },
  ];
  return (
    <PageLayout title={copy.title} description={copy.description}>
      <div className="grid min-w-0 gap-2">
        <ProjectGroupFilter label={copy.filterLabel} options={options} current={group} />
        {board.unreadable.length === 0 ? null : (
          <p className="flex min-w-0 items-center gap-1.5 text-small text-muted-foreground" data-plan-unreadable="">
            <Ban aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="min-w-0 break-words">{fillMessage(copy.unreadable, { projects: board.unreadable.map((project) => project.fullName).join(", ") })}</span>
          </p>
        )}
      </div>
      <div className="min-w-0 xl:hidden">
        <PageTabs
          label={copy.tabsLabel}
          current={current}
          tabs={board.columns.map((column) => ({
            key: column.key,
            label: copy.columns[column.key],
            href: buildHref({ group, column: column.key }),
            icon: COLUMN_ICONS[column.key],
            count: column.count,
          }))}
        />
      </div>
      <PlanBoardView board={board} current={current} copy={{ plan: copy, statuses: messages.roadmapView }} actions={{ move: movePlanItemAction, reorder: reorderPlanItemsAction, pickRoadmap: pickPlanRoadmapAction, send: sendPlanPicksAction }} />
    </PageLayout>
  );
}
