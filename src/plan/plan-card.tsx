"use client";

// One card of the board (PL-1): a roadmap item as a button (its ID, chips only when set, two lines of the outcome) that
// opens the shared details dialog with the full outcome, status, stage, what blocks it, its prerequisites, the open
// promotion issue and a link to the item on its roadmap page. In Backlog and Next (PL-2, BD-1) a line above it holds
// the drag handle, in Next the card's project and roadmap, and the "Move to…" menu. The board's card (the theme's
// `Board`) renders the list item around it.
import { Badge, DetailTable } from "@softure-ai/theme-notion";
import { TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { describeStatus, StatusPill } from "../project-page/project-page-sections.tsx";
import { groupStatus } from "../roadmap/build-roadmap-view.ts";
import { AppLink } from "../shell/app-link.tsx";
import { DetailsDialog } from "../shell/details-dialog.tsx";
import { InlineMarkdown } from "../shell/inline-markdown.tsx";
import { ItemIdBadge } from "../shell/item-id-columns.tsx";
import type { PlanCard as PlanCardData, PlanRoadmapGroup } from "./build-plan-board.ts";
import { getRepositoryName } from "./repository-name.ts";
import { OutboundLink } from "../shell/outbound-link.tsx";

export interface PlanCardCopy {
  readonly plan: AppMessages["plan"];
  readonly statuses: AppMessages["roadmapView"];
}

export interface PlanCardProps {
  readonly card: PlanCardData;
  readonly group: Pick<PlanRoadmapGroup, "projectName" | "slug" | "title">;
  readonly copy: PlanCardCopy;
  /** The drag handle (Backlog and Next), before the card. */
  readonly handle?: ReactNode;
  /** The "Move to…" menu, after the card. */
  readonly menu?: ReactNode;
  /** Show the project and roadmap on the card (Next mixes roadmaps). */
  readonly isGroupShown?: boolean;
}

/** A chip in a narrow column wraps its words instead of cutting them; the theme has no such Badge prop yet (SOFTURE/AI#1609). */
const WRAPPING_CHIP = "h-auto min-h-5 whitespace-normal break-words";

// The board's card (the theme's) draws the border and the padding; the button inside fills it.
const CARD_CLASS =
  "grid w-full min-w-0 gap-1.5 rounded-sm text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function getItemHref(group: Pick<PlanRoadmapGroup, "projectName" | "slug">, id: string): string {
  return `/projects/${group.projectName}/roadmaps/${encodeURIComponent(group.slug)}#item-${id}`;
}

function CardChips({ card, copy }: { readonly card: PlanCardData; readonly copy: PlanCardCopy }) {
  return (
    <>
      {card.stage === null ? null : (
        <Badge variant="tag" color="blue" className={WRAPPING_CHIP} data-card-chip="stage">
          {card.stage}
        </Badge>
      )}
      {card.isBlocked ? (
        <Badge variant="tag" color="orange" className={`${WRAPPING_CHIP} gap-1`} data-card-chip="blocked">
          <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
          {copy.plan.blocked}
        </Badge>
      ) : null}
      {card.waitsForDeploy ? (
        <Badge variant="tag" color="yellow" className={WRAPPING_CHIP} data-card-chip="deploy">
          {copy.plan.waitsForDeploy}
        </Badge>
      ) : null}
    </>
  );
}

export function PlanCard({ card, group, copy, handle, menu, isGroupShown = false }: PlanCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { plan } = copy;
  const groupLabel = fillMessage(plan.groupLabel, { project: group.projectName, title: group.title });
  const shortGroupLabel = fillMessage(plan.groupLabel, { project: getRepositoryName(group.projectName), title: group.title });
  // In Next the handle, the card's project and roadmap and the menu share a line above the card, so the card keeps the
  // narrow column's whole width; elsewhere the menu sits beside the card.
  const isHeaderShown = isGroupShown || handle !== undefined;
  return (
    <>
      {isHeaderShown ? (
        <div className="flex min-w-0 items-center gap-1 pb-1" data-card-header="">
          {handle}
          <span className="line-clamp-2 min-w-0 flex-1 break-words text-small text-muted-foreground" title={groupLabel} data-card-group="">
            {isGroupShown ? shortGroupLabel : null}
          </span>
          {menu}
        </div>
      ) : null}
      <div className="flex min-w-0 items-start gap-1">
        <button type="button" className={`${CARD_CLASS} flex-1`} onClick={() => setIsOpen(true)} aria-label={fillMessage(plan.openCard, { id: card.id })} aria-haspopup="dialog">
          <span className="flex min-w-0 flex-wrap items-center gap-1.5" data-card-line="">
            <span className="font-semibold">
              <ItemIdBadge id={card.id} />
            </span>
            <CardChips card={card} copy={copy} />
          </span>
          {card.outcome === null ? null : (
            <span className="line-clamp-2 min-w-0 break-words text-small" data-card-outcome="">
              {card.outcome}
            </span>
          )}
        </button>
        {isHeaderShown ? null : menu}
      </div>
      <DetailsDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        dialogKey="plan-card"
        closeLabel={plan.close}
        facts={
          <>
            <ItemIdBadge id={card.id} />
            <span className="min-w-0 break-words">{groupLabel}</span>
          </>
        }
        title={card.outcome === null ? card.id : <InlineMarkdown text={card.outcome} />}
        footer={
          <AppLink href={getItemHref(group, card.id)} className="text-ui-medium underline underline-offset-2" data-item-link="">
            {plan.openItem}
          </AppLink>
        }
      >
        <DetailTable
          label={fillMessage(plan.detailsLabel, { id: card.id })}
          rows={[
            { key: "status", label: plan.statusLabel, value: <StatusPill group={groupStatus(card.status)}>{describeStatus(copy.statuses, card.status)}</StatusPill> },
            { key: "stage", label: plan.stageLabel, value: card.stage },
            { key: "blocked", label: plan.blockedReasonLabel, value: card.blockedReason === null ? null : <InlineMarkdown text={card.blockedReason} /> },
            { key: "prerequisites", label: plan.prerequisitesLabel, value: card.prerequisites.length === 0 ? null : card.prerequisites.join(", ") },
            {
              key: "issue",
              label: plan.issueLabel,
              value:
                card.issue === null ? null : (
                  <OutboundLink href={card.issue.url} data-card-issue={card.issue.number}>
                    {fillMessage(plan.issueLink, { number: card.issue.number })}
                  </OutboundLink>
                ),
            },
            { key: "project", label: plan.projectLabel, value: group.projectName },
            { key: "roadmap", label: plan.roadmapLabel, value: group.title },
          ]}
        />
        {card.outcome === null ? <p className="text-small text-muted-foreground">{plan.noOutcome}</p> : null}
      </DetailsDialog>
    </>
  );
}
