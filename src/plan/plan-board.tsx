"use client";

// The board (PL-1, BD-1) on the theme's `Board`: from 1280 px (`xl`) the four columns side by side, each with its
// heading and count; below, the shared tabs with one column shown (the column in the address), the others hidden with
// CSS so the keyboard skips them. In Backlog, Sent and In progress each roadmap is one card (the theme's section card:
// the repository's name, the roadmap's title, its kind, done/total, a link to the roadmap page, its items inside),
// folded in Backlog and open elsewhere. Next is one list in the owner's order, each card naming its project and
// roadmap, with "Send to work" (PL-3) at its top. A pointer drags a Backlog or Next card by its handle: from Backlog
// into a place in Next, back, or to a new place in Next; a whole Backlog roadmap moves by the handle in its header into
// a place in Next, where all its items land. Sent and In progress follow the projects and take no drop. The "Move to…"
// menu stays on Backlog and Next cards for the keyboard and a phone. A drop shows at once and goes back if the save
// fails.
import { Badge, Board, ICON_STROKE_WIDTH, SortableHandle, type BoardColumnData, type BoardMove, type BoardSectionMove } from "@softure-ai/theme-notion";
import { Eye } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { fillMessage } from "../../messages/index.ts";
import { AppLink } from "../shell/app-link.tsx";
import type { PlanBoard, PlanRoadmapGroup, PlanRoadmapKind } from "./build-plan-board.ts";
import { PLAN_COLUMNS, type PlanColumn } from "./place-plan-item.ts";
import { PlanCard, type PlanCardCopy } from "./plan-card.tsx";
import {
  applyDrop,
  applyRoadmapDrop,
  buildBoardLayout,
  getDropWrite,
  getLayoutSignature,
  withColumns,
  getRoadmapDropWrite,
  MOVABLE_COLUMNS,
  type PlanBoardEntry,
  type PlanBoardLayout,
  type PlanDropWrite,
} from "./plan-board-layout.ts";
import type { PlanMoveState } from "./plan-move-state.ts";
import { MoveError, MoveMenu, type PlanMoveActions, type PlanNextEntry } from "./plan-moves.tsx";
import { getRepositoryName } from "./repository-name.ts";
import { SendPicksControl } from "./send-picks-dialog.tsx";
import type { SendPicksAction } from "./send-picks-state.ts";

const KIND_COLORS: Readonly<Record<PlanRoadmapKind, "green" | "gray" | "brown">> = { active: "green", queued: "gray", later: "brown" };

/** The columns whose roadmap sections start folded: Backlog is long (put-off roadmaps included). */
const FOLDED_COLUMNS: ReadonlySet<PlanColumn> = new Set(["backlog"]);

/** Where a card of each movable column may come from. */
const ACCEPTED_FROM: Readonly<Partial<Record<PlanColumn, PlanColumn>>> = { backlog: "next", next: "backlog" };

/** A whole roadmap moves from Backlog into Next only: Backlog's sections lift, Next takes them as their cards. */
const ROADMAP_SOURCE: PlanColumn = "backlog";
const ROADMAP_TARGET: PlanColumn = "next";

// Below 1280 px only the column in the address shows; literal classes, so the styles exist for every column.
const SHOWN_BELOW_XL: Readonly<Record<PlanColumn, string>> = {
  backlog: "max-xl:[&>[data-slot=board-column]:not([data-column=backlog])]:hidden",
  next: "max-xl:[&>[data-slot=board-column]:not([data-column=next])]:hidden",
  sent: "max-xl:[&>[data-slot=board-column]:not([data-column=sent])]:hidden",
  in_progress: "max-xl:[&>[data-slot=board-column]:not([data-column=in_progress])]:hidden",
};

// Next says what it is for in its header while empty, so the theme's own empty line is left out there.
const NEXT_EMPTY_LINE_HIDDEN = "[&>[data-column=next]_[data-slot=board-column-empty]]:hidden";

const EYE_CLASS =
  "-my-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/** The board's writes, as the page passes its server actions: the owner's moves (PL-2, BD-1) and the send (PL-3). */
export interface PlanBoardActions extends PlanMoveActions {
  readonly send: SendPicksAction;
}

function RoadmapHeader({ group, copy }: { readonly group: PlanRoadmapGroup; readonly copy: PlanCardCopy }) {
  const { plan } = copy;
  const title = fillMessage(plan.groupLabel, { project: group.projectName, title: group.title });
  const openLabel = fillMessage(plan.openRoadmap, { project: group.projectName, title: group.title });
  return (
    <span className="grid w-full min-w-0 gap-0.5 py-1" title={title} data-roadmap-group={`${group.projectName}#${group.slug}`} data-roadmap-kind={group.kind}>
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
  );
}

interface BoardCardProps {
  readonly entry: PlanBoardEntry;
  readonly column: PlanColumn;
  readonly copy: PlanCardCopy;
  readonly actions: PlanMoveActions;
  readonly onResult: (message: string | null) => void;
}

/** One card: in Backlog and Next with its drag handle and "Move to…" menu; in Next also with its project and roadmap. */
function BoardCard({ entry, column, copy, actions, onResult }: BoardCardProps) {
  const { card, group } = entry;
  const isMovable = MOVABLE_COLUMNS.has(column);
  return (
    <div className="grid min-w-0" data-card={card.id} data-card-status={card.status} data-card-project={group.projectName}>
      <PlanCard
        card={card}
        group={group}
        copy={copy}
        isGroupShown={column === "next"}
        handle={isMovable ? <SortableHandle label={fillMessage(copy.plan.move.handleLabel, { id: card.id })} className="shrink-0" /> : undefined}
        menu={isMovable ? <MoveMenu card={card} group={group} current={column === "next" ? "next" : "backlog"} copy={copy} actions={actions} onResult={onResult} /> : undefined}
      />
    </div>
  );
}

function toBoardColumns(layout: PlanBoardLayout, copy: PlanCardCopy): BoardColumnData[] {
  const { plan } = copy;
  return layout.columns.map((column): BoardColumnData => {
    const from = ACCEPTED_FROM[column.id];
    const rule = from === undefined ? { disabled: true } : { accepts: (_id: string, fromColumn: string) => fromColumn === from };
    const base = { id: column.id, label: plan.columns[column.id], ...rule };
    if (column.sections === undefined) {
      const takesRoadmaps = column.id === ROADMAP_TARGET ? { takesSections: true, acceptsSection: (_id: string, fromColumn: string) => fromColumn === ROADMAP_SOURCE } : {};
      return { ...base, ...takesRoadmaps, items: column.items };
    }
    return {
      ...base,
      // Backlog's roadmaps lift as a whole; no column hands a roadmap back to Backlog.
      ...(column.id === ROADMAP_SOURCE ? { sectionsMovable: true, acceptsSection: () => false } : {}),
      sections: column.sections.flatMap((section) => {
        const group = layout.groups.get(section.id);
        return group === undefined
          ? []
          : [
              {
                id: section.id,
                label: fillMessage(plan.groupLabel, { project: getRepositoryName(group.projectName), title: group.title }),
                header: <RoadmapHeader group={group} copy={copy} />,
                items: section.items,
                isOpenInitially: !FOLDED_COLUMNS.has(column.id),
              },
            ];
      }),
    };
  });
}

function isPlanColumn(value: string): value is PlanColumn {
  return (PLAN_COLUMNS as readonly string[]).includes(value);
}

function getNextEntries(layout: PlanBoardLayout): PlanNextEntry[] {
  const next = layout.columns.find((column) => column.id === "next");
  return (next?.items ?? []).flatMap((key) => {
    const entry = layout.entries.get(key);
    return entry === undefined ? [] : [entry];
  });
}

/** A drop that writes something. */
type PlanSavedDrop = Exclude<PlanDropWrite, { readonly kind: "none" }>;

function runWrite(write: PlanSavedDrop, actions: PlanMoveActions): Promise<PlanMoveState> {
  if (write.kind === "pick") {
    return actions.move({ pick: write.pick, to: "next", order: write.order });
  }
  if (write.kind === "unpick") {
    return actions.move({ pick: write.pick, to: "backlog" });
  }
  return actions.reorder(write.order);
}

/** The layout the board shows right after a drop. */
type ShownAfter = (current: PlanBoardLayout) => PlanBoardLayout;

/** The write a drop makes. */
interface SaveDrop {
  (): Promise<PlanMoveState>;
}

export interface PlanBoardViewProps {
  readonly board: PlanBoard;
  /** The column shown below 1280 px. */
  readonly current: PlanColumn;
  readonly copy: PlanCardCopy;
  /** The owner's moves (PL-2, BD-1) and the send to work (PL-3): the page passes its server actions. */
  readonly actions: PlanBoardActions;
}

export function PlanBoardView({ board, current, copy, actions }: PlanBoardViewProps) {
  const { plan } = copy;
  const stored = useMemo(() => buildBoardLayout(board), [board]);
  const signature = getLayoutSignature(stored);
  // The order shown: the stored one, or a drop not saved yet. A new stored order (the re-render after a write) wins.
  // Only the order is kept: what the cards say always comes from the board just read.
  const [shown, setShown] = useState({ signature, columns: stored.columns });
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  if (shown.signature !== signature) {
    setShown({ signature, columns: stored.columns });
  }
  const layout = shown.signature === signature ? withColumns(stored, shown.columns) : stored;

  // Shows a drop at once and saves it; a failed save (or a lost answer) puts the stored order back.
  const showAndSave = (shownAfter: ShownAfter, save: SaveDrop) => {
    setShown((state) => ({ ...state, columns: shownAfter(withColumns(stored, state.columns)).columns }));
    startTransition(async () => {
      // A lost answer (the network, a server error) reads as not saved.
      const result = await save().catch((): PlanMoveState => ({ status: "failed", message: plan.move.failed }));
      if (result.status === "failed") {
        // Back to the stored order, unless a newer one came in meanwhile.
        setShown((state) => (state.signature === signature ? { signature, columns: stored.columns } : state));
        setError(result.message);
      } else {
        setError(null);
      }
    });
  };

  const onMove = (move: BoardMove) => {
    const write = getDropWrite(layout, move);
    if (write.kind !== "none") {
      showAndSave((current) => applyDrop(current, move), () => runWrite(write, actions));
    }
  };

  // A whole Backlog roadmap dropped into a place in Next: all its items are picked there.
  const onMoveSection = (move: BoardSectionMove) => {
    if (move.fromColumn !== ROADMAP_SOURCE || move.toColumn !== ROADMAP_TARGET) {
      return;
    }
    const drop = { sectionId: move.id, toIndex: move.toIndex };
    const write = getRoadmapDropWrite(layout, drop);
    if (write.kind !== "none") {
      showAndSave((current) => applyRoadmapDrop(current, drop), () => actions.pickRoadmap({ picks: write.picks, order: write.order }));
    }
  };

  const nextEntries = getNextEntries(layout);
  return (
    <div className="grid min-w-0 gap-2">
      <MoveError message={error} />
      <Board
        label={plan.boardLabel}
        layout="fill"
        dragBy="handle"
        columns={toBoardColumns(layout, copy)}
        onMove={onMove}
        onMoveSection={onMoveSection}
        sectionVariant="card"
        sectionHandleLabel={plan.move.roadmapHandleLabel}
        sectionInstructions={plan.move.roadmapInstructions}
        emptyText={plan.columnEmpty}
        instructions={plan.move.instructions}
        announcements={plan.board}
        getItemLabel={(key) => layout.entries.get(key)?.card.id ?? key}
        renderCard={(key, columnId) => {
          const entry = layout.entries.get(key);
          return entry === undefined || !isPlanColumn(columnId) ? null : <BoardCard entry={entry} column={columnId} copy={copy} actions={actions} onResult={setError} />;
        }}
        renderColumnHeader={(columnId) =>
          columnId === "next" ? (
            <div className="grid w-full min-w-0 gap-2">
              <SendPicksControl entries={nextEntries} copy={copy} send={actions.send} />
              {nextEntries.length === 0 ? (
                <p className="text-small text-muted-foreground" data-column-empty="">
                  {plan.nextEmpty}
                </p>
              ) : null}
            </div>
          ) : null
        }
        className={`${SHOWN_BELOW_XL[current]} ${NEXT_EMPTY_LINE_HIDDEN}`}
        data-plan-board=""
      />
    </div>
  );
}
