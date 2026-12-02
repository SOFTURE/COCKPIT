"use client";

// The owner's moves on the Board (PL-2). A card in Backlog or Next has a "Move to…" menu (the theme's RowActionsMenu:
// Backlog, Next; the column it is in is off). Next is one list in the owner's order across projects, reordered with the
// theme's SortableList by its drag handle or the keyboard; the new order shows at once and goes back if the save fails.
// The server actions come in as props, so the page decides what runs.
import { ICON_STROKE_WIDTH, RowActionsMenu, SortableHandle, SortableItem, SortableList } from "@softure-ai/theme-notion";
import { Inbox, Star } from "lucide-react";
import { useState, useTransition } from "react";
import { fillMessage } from "../../messages/index.ts";
import type { PlanCard as PlanCardData, PlanRoadmapGroup } from "./build-plan-board.ts";
import type { PlanMoveTarget } from "./move-plan-item.ts";
import type { PlanMoveState } from "./plan-move-state.ts";
import { getPickKey, toPick, type PickRef } from "./plan-picks.ts";
import { PlanCard, type PlanCardCopy } from "./plan-card.tsx";

export interface PlanMoveActions {
  readonly move: (input: { readonly pick: PickRef; readonly to: PlanMoveTarget }) => Promise<PlanMoveState>;
  readonly reorder: (order: readonly PickRef[]) => Promise<PlanMoveState>;
}

type GroupRef = Pick<PlanRoadmapGroup, "projectKey" | "projectName" | "slug" | "title">;

function MoveError({ message }: { readonly message: string | null }) {
  return message === null ? null : (
    <p role="alert" className="pt-1 text-small text-destructive" data-move-error="">
      {message}
    </p>
  );
}

interface MoveMenuProps {
  readonly card: PlanCardData;
  readonly group: GroupRef;
  readonly current: PlanMoveTarget;
  readonly copy: PlanCardCopy;
  readonly actions: PlanMoveActions;
  readonly onResult: (message: string | null) => void;
}

function MoveMenu({ card, group, current, copy, actions, onResult }: MoveMenuProps) {
  const [isPending, startTransition] = useTransition();
  const { move } = copy.plan;
  const select = (to: PlanMoveTarget) => {
    startTransition(async () => {
      const result = await actions.move({ pick: toPick(group, card), to });
      onResult(result.status === "failed" ? result.message : null);
    });
  };
  return (
    <RowActionsMenu
      label={fillMessage(move.menuLabel, { id: card.id })}
      // Touch-sized on a phone: outside ListEntry the theme's trigger stays 28 px (SOFTURE/AI#1620).
      className="shrink-0 max-md:size-touch-target"
      actions={[
        {
          id: "move-backlog",
          label: move.toBacklog,
          icon: <Inbox aria-hidden="true" strokeWidth={ICON_STROKE_WIDTH} />,
          onSelect: () => select("backlog"),
          isDisabled: isPending || current === "backlog",
        },
        {
          id: "move-next",
          label: move.toNext,
          icon: <Star aria-hidden="true" strokeWidth={ICON_STROKE_WIDTH} />,
          onSelect: () => select("next"),
          isDisabled: isPending || current === "next",
        },
      ]}
    />
  );
}

export interface PlanBacklogCardProps {
  readonly card: PlanCardData;
  readonly group: GroupRef;
  readonly copy: PlanCardCopy;
  readonly actions: PlanMoveActions;
}

/** A Backlog card with its "Move to…" menu, as a list item. */
export function PlanBacklogCard({ card, group, copy, actions }: PlanBacklogCardProps) {
  const [error, setError] = useState<string | null>(null);
  return (
    <li className="min-w-0" data-card={card.id} data-card-status={card.status}>
      <PlanCard card={card} group={group} copy={copy} menu={<MoveMenu card={card} group={group} current="backlog" copy={copy} actions={actions} onResult={setError} />} />
      <MoveError message={error} />
    </li>
  );
}

export interface PlanNextEntry {
  readonly card: PlanCardData;
  readonly group: GroupRef;
}

export interface PlanNextListProps {
  /** The picks shown, in the owner's order. */
  readonly entries: readonly PlanNextEntry[];
  readonly copy: PlanCardCopy;
  readonly actions: PlanMoveActions;
}

function getEntryKey(entry: PlanNextEntry): string {
  return getPickKey(toPick(entry.group, entry.card));
}

/** Next: the owner's picks in order, each with its project and roadmap, a drag handle and the "Move to…" menu. */
export function PlanNextList({ entries, copy, actions }: PlanNextListProps) {
  const byKey = new Map(entries.map((entry) => [getEntryKey(entry), entry]));
  const [order, setOrder] = useState(() => entries.map(getEntryKey));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const { plan } = copy;
  const reorder = (next: string[]) => {
    const previous = order;
    setOrder(next);
    startTransition(async () => {
      const picks = next.flatMap((key) => {
        const entry = byKey.get(key);
        return entry === undefined ? [] : [toPick(entry.group, entry.card)];
      });
      const result = await actions.reorder(picks);
      if (result.status === "failed") {
        setOrder(previous);
        setError(result.message);
      } else {
        setError(null);
      }
    });
  };
  return (
    <div className="grid min-w-0 gap-1">
      <MoveError message={error} />
      <SortableList
        label={plan.nextListLabel}
        as="ol"
        items={order}
        onReorder={reorder}
        dragBy="handle"
        instructions={plan.move.instructions}
        announcements={{ pickedUp: plan.move.pickedUp, moved: plan.move.moved, dropped: plan.move.dropped, cancelled: plan.move.cancelled }}
        getItemLabel={(key) => byKey.get(key)?.card.id ?? key}
        className="grid min-w-0 gap-2"
        data-next-list=""
      >
        {order.map((key) => {
          const entry = byKey.get(key);
          return entry === undefined ? null : <NextItem key={key} pickKey={key} entry={entry} copy={copy} actions={actions} />;
        })}
      </SortableList>
    </div>
  );
}

// The handle is touch-sized on a phone by hand, as the menu trigger (SOFTURE/AI#1620).
function NextItem({ pickKey, entry, copy, actions }: { readonly pickKey: string; readonly entry: PlanNextEntry; readonly copy: PlanCardCopy; readonly actions: PlanMoveActions }) {
  const [error, setError] = useState<string | null>(null);
  const { card, group } = entry;
  return (
    <SortableItem id={pickKey} className="min-w-0" data-card={card.id} data-card-status={card.status} data-card-project={group.projectName}>
      <PlanCard
        card={card}
        group={group}
        copy={copy}
        isGroupShown
        handle={<SortableHandle label={fillMessage(copy.plan.move.handleLabel, { id: card.id })} className="shrink-0 max-md:size-touch-target" />}
        menu={<MoveMenu card={card} group={group} current="next" copy={copy} actions={actions} onResult={setError} />}
      />
      <MoveError message={error} />
    </SortableItem>
  );
}
