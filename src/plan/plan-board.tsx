// The board's layout (PL-1): from 1280 px (`xl`) the five columns side by side, each a card with its heading and count;
// below, the shared tabs with one column shown (the column in the address). One render serves both: the columns not
// shown are hidden below `xl`. In a column, the cards sit under their roadmap (the repository's name, the roadmap's title, its
// kind, done/total and a link to the roadmap page), folded in Backlog and open elsewhere (the theme's FoldRow). Next
// (PL-2) is one list in the owner's order instead, each card naming its project and roadmap; Backlog and Next cards
// carry the "Move to…" menu. Next starts with "Send to work" (PL-3), which sends the picks it shows to their projects.
import { Badge, FoldRow, ICON_STROKE_WIDTH } from "@softure-ai/theme-notion";
import { Eye } from "lucide-react";
import { fillMessage } from "../../messages/index.ts";
import { AppLink } from "../shell/app-link.tsx";
import { SectionCard } from "../shell/section-card.tsx";
import type { PlanBoard, PlanBoardColumn, PlanRoadmapGroup, PlanRoadmapKind } from "./build-plan-board.ts";
import { PlanCard, type PlanCardCopy } from "./plan-card.tsx";
import { getRepositoryName } from "./repository-name.ts";
import { PlanBacklogCard, PlanNextList, type PlanMoveActions, type PlanNextEntry } from "./plan-moves.tsx";
import { SendPicksControl } from "./send-picks-dialog.tsx";
import type { SendPicksAction } from "./send-picks-state.ts";
import type { PlanColumn } from "./place-plan-item.ts";

const KIND_COLORS: Readonly<Record<PlanRoadmapKind, "green" | "gray" | "brown">> = { active: "green", queued: "gray", later: "brown" };

/** The columns whose roadmap groups start folded: Backlog is long (put-off roadmaps included). */
const FOLDED_COLUMNS: ReadonlySet<PlanColumn> = new Set(["backlog"]);

const EYE_CLASS =
  "-my-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** The board's writes, as the page passes its server actions: the owner's moves (PL-2) and the send to work (PL-3). */
export interface PlanBoardActions extends PlanMoveActions {
  readonly send: SendPicksAction;
}

interface ColumnProps {
  readonly column: PlanBoardColumn;
  readonly copy: PlanCardCopy;
  readonly actions: PlanBoardActions;
}

function RoadmapGroup({ group, column, copy, actions }: ColumnProps & { readonly group: PlanRoadmapGroup }) {
  const { plan } = copy;
  const title = fillMessage(plan.groupLabel, { project: group.projectName, title: group.title });
  const openLabel = fillMessage(plan.openRoadmap, { project: group.projectName, title: group.title });
  return (
    <div className="min-w-0" data-roadmap-group={`${group.projectName}#${group.slug}`} data-roadmap-kind={group.kind}>
      <FoldRow
        size="touch"
        align="start"
        isOpenInitially={!FOLDED_COLUMNS.has(column.key)}
        summary={
          <span className="grid w-full min-w-0 gap-0.5" title={title}>
            <span className="min-w-0 break-words text-small text-muted-foreground" data-roadmap-project="">
              {getRepositoryName(group.projectName)}
            </span>
            <span className="min-w-0 break-words text-ui-medium leading-6" data-roadmap-title="">
              {group.title}
            </span>
            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
              <Badge variant="tag" color={KIND_COLORS[group.kind]} data-roadmap-kind-chip={group.kind}>
                {plan.kinds[group.kind]}
              </Badge>
              <span className="text-small text-muted-foreground tabular-nums" aria-label={fillMessage(plan.progressLabel, { done: group.done, total: group.total })}>
                {fillMessage(plan.progress, { done: group.done, total: group.total })}
              </span>
              <AppLink href={`/projects/${group.projectName}/roadmaps/${encodeURIComponent(group.slug)}`} aria-label={openLabel} title={openLabel} className={EYE_CLASS} data-roadmap-link="">
                <Eye aria-hidden="true" strokeWidth={ICON_STROKE_WIDTH} className="size-4" />
              </AppLink>
            </span>
          </span>
        }
      >
        <ul aria-label={fillMessage(plan.cardsLabel, { title, column: plan.columns[column.key] })} className="grid min-w-0 gap-2 pt-1 pb-2">
          {group.cards.map((card) =>
            column.key === "backlog" ? (
              <PlanBacklogCard key={card.id} card={card} group={group} copy={copy} actions={actions} />
            ) : (
              <li key={card.id} className="min-w-0" data-card={card.id} data-card-status={card.status}>
                <PlanCard card={card} group={group} copy={copy} />
              </li>
            ),
          )}
        </ul>
      </FoldRow>
    </div>
  );
}

function NextBody({ column, copy, actions }: ColumnProps) {
  const entries: PlanNextEntry[] = column.groups.flatMap((group) => group.cards.map((card) => ({ card, group })));
  // A new set or order of picks from the server starts the list afresh; the send control stays, so its dialog keeps
  // showing the results while the sent items leave the list.
  const listKey = entries.map((entry) => `${entry.group.projectKey}|${entry.group.slug}|${entry.card.id}`).join(",");
  return (
    <div className="grid min-w-0 gap-3">
      <SendPicksControl entries={entries} copy={copy} send={actions.send} />
      {entries.length === 0 ? (
        <p className="text-small text-muted-foreground" data-column-empty="">
          {copy.plan.nextEmpty}
        </p>
      ) : (
        <PlanNextList key={listKey} entries={entries} copy={copy} actions={actions} />
      )}
    </div>
  );
}

function ColumnBody({ column, copy, actions }: ColumnProps) {
  if (column.key === "next") {
    return <NextBody column={column} copy={copy} actions={actions} />;
  }
  if (column.groups.length === 0) {
    return <p className="text-small text-muted-foreground" data-column-empty="">{copy.plan.columnEmpty}</p>;
  }
  return (
    <div className="grid min-w-0 gap-1">
      {column.groups.map((group) => (
        <RoadmapGroup key={`${group.projectKey}#${group.slug}`} group={group} column={column} copy={copy} actions={actions} />
      ))}
    </div>
  );
}

export interface PlanBoardViewProps {
  readonly board: PlanBoard;
  /** The column shown below 1280 px. */
  readonly current: PlanColumn;
  readonly copy: PlanCardCopy;
  /** The owner's moves (PL-2) and the send to work (PL-3): the page passes its server actions. */
  readonly actions: PlanBoardActions;
}

export function PlanBoardView({ board, current, copy, actions }: PlanBoardViewProps) {
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-5 xl:items-start" aria-label={copy.plan.boardLabel} role="group" data-plan-board="">
      {board.columns.map((column) => (
        <div key={column.key} className={`min-w-0 ${column.key === current ? "" : "max-xl:hidden"}`.trim()} data-column={column.key} data-column-count={column.count}>
          <SectionCard id={`plan-column-${column.key}`} title={copy.plan.columns[column.key]} count={column.count}>
            <ColumnBody column={column} copy={copy} actions={actions} />
          </SectionCard>
        </div>
      ))}
    </div>
  );
}
