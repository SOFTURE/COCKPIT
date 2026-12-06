"use client";

// The owner's moves on the Board (PL-2, BD-1): a card in Backlog or Next has a "Move to…" menu (the theme's
// RowActionsMenu: Backlog, Next; the column it is in is off), which a keyboard and a phone use; a pointer drags the
// card by its handle instead (the board, `plan-board.tsx`). The server actions come in as props, so the page decides
// what runs.
import { ICON_STROKE_WIDTH, RowActionsMenu } from "@softure-ai/theme-notion";
import { Inbox, Star } from "lucide-react";
import { useTransition } from "react";
import { fillMessage } from "../../messages/index.ts";
import type { PlanCard as PlanCardData, PlanRoadmapGroup } from "./build-plan-board.ts";
import type { PlanMoveTarget } from "./move-plan-item.ts";
import type { PlanMoveState } from "./plan-move-state.ts";
import { toPick, type PickRef } from "./plan-picks.ts";
import type { PlanCardCopy } from "./plan-card.tsx";

export interface PlanMoveInput {
  readonly pick: PickRef;
  readonly to: PlanMoveTarget;
  /** Next's shown order once a pick dropped into a place sits in it; without it the pick lands last. */
  readonly order?: readonly PickRef[];
}

export interface PlanMoveActions {
  readonly move: (input: PlanMoveInput) => Promise<PlanMoveState>;
  readonly reorder: (order: readonly PickRef[]) => Promise<PlanMoveState>;
  /** A whole roadmap dragged into Next: its Backlog items picked into the drop place. */
  readonly pickRoadmap: (input: { readonly picks: readonly PickRef[]; readonly order: readonly PickRef[] }) => Promise<PlanMoveState>;
}

type GroupRef = Pick<PlanRoadmapGroup, "projectKey" | "projectName" | "slug" | "title">;

/** One pick shown in Next: the card and the roadmap it belongs to. */
export interface PlanNextEntry {
  readonly card: PlanCardData;
  readonly group: GroupRef;
}

export function MoveError({ message }: { readonly message: string | null }) {
  return message === null ? null : (
    <p role="alert" className="text-small text-destructive" data-move-error="">
      {message}
    </p>
  );
}

export interface MoveMenuProps {
  readonly card: PlanCardData;
  readonly group: GroupRef;
  readonly current: PlanMoveTarget;
  readonly copy: PlanCardCopy;
  readonly actions: PlanMoveActions;
  /** The move's result: null when it was saved, else the words to show. */
  readonly onResult: (message: string | null) => void;
}

export function MoveMenu({ card, group, current, copy, actions, onResult }: MoveMenuProps) {
  const [isPending, startTransition] = useTransition();
  const { move } = copy.plan;
  const select = (to: PlanMoveTarget) => {
    startTransition(async () => {
      // A lost answer (the network, a server error) reads as not saved.
      const result = await actions.move({ pick: toPick(group, card), to }).catch((): PlanMoveState => ({ status: "failed", message: move.failed }));
      onResult(result.status === "failed" ? result.message : null);
    });
  };
  return (
    <RowActionsMenu
      label={fillMessage(move.menuLabel, { id: card.id })}
      className="shrink-0"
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
